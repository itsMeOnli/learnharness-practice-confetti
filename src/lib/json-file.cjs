'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

/** Write `value` as JSON atomically: temp file, fsync, rename. */
function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  let fd;
  try {
    fd = fs.openSync(temporary, 'wx', 0o600);
    fs.writeFileSync(fd, JSON.stringify(value));
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(temporary, file);
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    try { fs.unlinkSync(temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}

/**
 * Read a versioned JSON file. Missing → `fallback()`. A file stamped with a
 * newer version than `version` throws, so callers never rewrite data written
 * by a newer build. `onInvalid` decides what an unreadable/older file becomes.
 */
function readVersioned(file, version, fallback, onInvalid = fallback) {
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return fallback(); throw error; }
  let value;
  try { value = JSON.parse(raw); } catch { return onInvalid(); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return onInvalid();
  if (Number.isInteger(value.version) && value.version > version) {
    throw new Error(`${path.basename(file)} was written by a newer version of this plugin (format ${value.version}). Update the plugin; no data was changed.`);
  }
  if (value.version !== version) return onInvalid();
  return value;
}

module.exports = { writeJsonAtomic, readVersioned };
