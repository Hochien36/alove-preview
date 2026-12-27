'use strict';

const projectEvents = [...require('./project-films.json'), ...require('./project-concerts.json')];
const projectEventsById = new Map(projectEvents.map(event => [event.id, event]));
const previousDurations = new Map([
 ['project-coi-xay-gio-anh-sang', 12],
 ['project-a-dream-of-nora', 8]
]);

function insertProjectEvents(db) {
 const insert = db.prepare('INSERT OR IGNORE INTO events(id,title,kind,data) VALUES(?,?,?,?)');
 const find = db.prepare('SELECT data FROM events WHERE id=? AND kind=?');
 const update = db.prepare('UPDATE events SET data=? WHERE id=? AND kind=?');
 let inserted = 0;
 for (const event of projectEvents) {
  const result = insert.run(event.id, event.title, event.kind, JSON.stringify(event));
  inserted += result.changes;
  if (result.changes) continue;

  const row = find.get(event.id, event.kind);
  if (!row) continue;
  const current = JSON.parse(row.data);
  if (event.kind === 'concert') {
   // The original poster-only records had no demo designation.
   if (event.bookingState === 'open' && current.bookingState === 'closed' && current.isDemo === undefined) {
    const opened = {...current, bookingState: event.bookingState, status: event.status, isDemo: event.isDemo};
    update.run(JSON.stringify(opened), event.id, event.kind);
   }
   continue;
  }
  const addRelease = event.bookingState === 'open' && current.bookingState === 'closed' && !current.releaseDate;
  const enableAutoRelease = event.autoRelease === true && current.autoRelease === undefined;
  const addDuration = event.duration && (current.duration == null || current.duration === previousDurations.get(event.id));
  const addGenre = event.genre && !current.genre;
  if (!addRelease && !enableAutoRelease && !addDuration && !addGenre) continue;
  if (addRelease) Object.assign(current, {status: event.status, releaseDate: event.releaseDate, bookingState: event.bookingState});
  if (enableAutoRelease) {
   current.autoRelease = true;
   if (current.bookingState === 'closed') current.bookingState = event.bookingState;
  }
  if (addDuration) current.duration = event.duration;
  if (addGenre) current.genre = event.genre;
  if (event.metadataDraft) current.metadataDraft ??= true;
  update.run(JSON.stringify(current), event.id, event.kind);
 }
 return inserted;
}

module.exports = {projectEventsById, insertProjectEvents};
