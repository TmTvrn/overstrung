/** Room on the graphics card for many small copies of one thing. Nothing is ever allocated after the start.
 *  The slots come in three runs: ones written once and kept, ones rewritten every picture, and a ring of ones that are thrown and then forgotten,
 *  whose whole flight the vertex shader works out from the moment and manner of their throwing. */
import * as THREE from 'three';

export class InstancePool {
  /** `names` are the vec4 attributes each copy carries, in order. */
  constructor(names, { kept = 0, each = 0, thrown = 0 }) {
    this.stride = names.length * 4;
    this.kept = kept;
    this.each = each;
    this.thrown = thrown;
    this.data = new Float32Array((kept + each + thrown) * this.stride);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, this.stride);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.names = names;
    this.ranges = [
      { start: 0, count: 0 },
      { start: 0, count: 0 },
    ];
    this.buffer.onUpload(() => this.taken());
    this.clear();
  }
  /** The base shape once, with this pool's attributes beside it. */
  dress(shape) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = shape.index;
    Object.assign(g.attributes, shape.attributes);
    this.names.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.instanceCount = 0;
    this.shape ||= g; // the one whose count is kept; others copy it
    return g;
  }
  clear() {
    this.data.fill(0, this.kept * this.stride);
    this.used = this.was = this.head = this.high = 0;
    this.until = -1;
    this.low = Infinity;
    this.top = -1;
    // With nothing in the list three sends the lot.
    this.whole = true;
    this.buffer.updateRanges.length = 0;
    this.buffer.needsUpdate = true;
  }
  begin() {
    this.used = 0;
  }
  /** Where to write one that lives for this picture only; -1 when there is no room. */
  now() {
    return this.used < this.each ? (this.kept + this.used++) * this.stride : -1;
  }
  /** Where to write one that is thrown and lives until `end`. The oldest makes way. */
  throw(end) {
    const i = this.head;
    this.head = (i + 1) % this.thrown;
    this.high = Math.max(this.high, i + 1);
    this.until = Math.max(this.until, end);
    this.low = Math.min(this.low, i);
    this.top = Math.max(this.top, i);
    return (this.kept + this.each + i) * this.stride;
  }
  /** Tell the card what changed. Returns whether there is anything to draw. */
  flush(time) {
    const { stride, kept, each, data } = this,
      first = kept * stride,
      busy = Math.max(this.used, this.was);
    if (this.used < this.was) data.fill(0, first + this.used * stride, first + this.was * stride);
    if (busy) this.stale(0, first, first + busy * stride);
    if (this.top >= 0) this.stale(1, first + (each + this.low) * stride, first + (each + this.top + 1) * stride);
    this.was = this.used;
    this.low = Infinity;
    this.top = -1;
    if (time > this.until) this.head = this.high = 0;
    this.shape.instanceCount = this.high ? kept + each + this.high : kept + this.used;
    return this.shape.instanceCount > 0;
  }
  /** Pictures can be worked out and never drawn, so what is stale adds up until the card has taken it. */
  stale(which, from, to) {
    const r = this.ranges[which],
      list = this.buffer.updateRanges;
    if (r.count) {
      to = Math.max(to, r.start + r.count);
      from = Math.min(from, r.start);
    } else if (!this.whole) list.push(r);
    r.start = from;
    r.count = to - from;
    this.buffer.needsUpdate = true;
  }
  /** The card has taken it (three empties the list itself). */
  taken() {
    this.whole = false;
    this.ranges[0].count = this.ranges[1].count = 0;
  }
}
