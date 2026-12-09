'use strict';
/**
 * Seen conclude-call IDs, newest last, capped so the file stays small. Kept as
 * an ordered list plus a Set for lookups.
 */
const SEEN_LIMIT = 2000;

class SeenIds {
  constructor(ids = [], limit = SEEN_LIMIT) {
    this.limit = limit;
    this.list = [];
    this.set = new Set();
    this.add(ids);
  }
  has(id) { return this.set.has(id); }
  get size() { return this.list.length; }
  /** Add IDs in order; returns how many were new. Oldest IDs fall off past the limit. */
  add(ids) {
    let added = 0;
    for (const id of ids) {
      if (typeof id !== 'string' || !id || this.set.has(id)) continue;
      this.list.push(id);
      this.set.add(id);
      added += 1;
    }
    if (this.list.length > this.limit) {
      for (const old of this.list.splice(0, this.list.length - this.limit)) this.set.delete(old);
    }
    return added;
  }
  toJSON() { return [...this.list]; }
}

module.exports = { SeenIds, SEEN_LIMIT };
