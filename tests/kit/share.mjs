/** Many games, and more than one processor to play them on. */
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const HANDS = Math.max(1, Math.min(4, os.availableParallelism() - 1));

/** What `work`, a module's one function, says to each of `jobs`, in the order they were asked. The first that throws is what this throws. */
export async function share(work, jobs) {
  const answers = [];
  let next = 0;
  const hand = () =>
    new Promise((done, fail) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { work: String(work) } });
      const give = () => (next < jobs.length ? worker.postMessage([next, jobs[next++]]) : done(worker.terminate()));
      worker.on('error', fail);
      worker.on('message', ([i, answer]) => {
        answers[i] = answer;
        give();
      });
      give();
    });
  await Promise.all(Array.from({ length: Math.min(HANDS, jobs.length) }, hand));
  return answers;
}

if (!isMainThread) {
  const { default: work } = await import(workerData.work);
  parentPort.on('message', ([i, job]) => parentPort.postMessage([i, work(job)]));
}
