/** For tests that would rather say everything that is wrong than stop at the first thing. */
export function report() {
  let failed = 0;
  return {
    ok(name, pass, note = '') {
      if (!pass) failed++;
      console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`);
    },
    end() {
      console.log(failed ? `${failed} FAILED` : 'PASS');
      process.exit(failed ? 1 : 0);
    },
  };
}
