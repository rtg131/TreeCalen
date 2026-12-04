const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LONG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = 86_400_000;

export function formatTime(ms: number) {
  const d = new Date(ms);
  const h = d.getHours();
  const m = d.getMinutes();
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
const daysFromToday = (ms: number, now: number) => Math.round((startOfDay(ms) - startOfDay(now)) / DAY);

type When = { startTime: number; endTime: number; allDay?: boolean };

/** "Now", "Today 7 PM", "Tomorrow 12 PM", "Sat 8 PM", "Dec 4". */
export function shortWhen({ startTime, endTime, allDay }: When, now = Date.now()) {
  if (startTime <= now && endTime >= now) return allDay ? "All day today" : `Now · until ${formatTime(endTime)}`;
  const days = daysFromToday(startTime, now);
  const time = allDay ? "all day" : formatTime(startTime);
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Tomorrow ${time}`;
  const s = new Date(startTime);
  if (days > 1 && days < 7) return `${DAYS[s.getDay()]} ${time}`;
  return `${MONTHS[s.getMonth()]} ${s.getDate()}${allDay ? "" : ` · ${time}`}`;
}

export function longWhen({ startTime, endTime, allDay }: When): [string, string] {
  const s = new Date(startTime);
  const day = `${LONG_DAYS[s.getDay()]}, ${LONG_MONTHS[s.getMonth()]} ${s.getDate()}`;
  if (allDay) return [day, "All day"];
  const e = new Date(endTime);
  const sameDay = e.toDateString() === s.toDateString();
  return [day, `${formatTime(startTime)} – ${sameDay ? "" : `${DAYS[e.getDay()]} `}${formatTime(endTime)}`];
}

/** Section header for a list grouped by day: "Today", "Tomorrow", "Saturday, Nov 22". */
export function dayHeader(ms: number, now = Date.now()) {
  const days = daysFromToday(ms, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  const d = new Date(ms);
  return `${LONG_DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function groupByDay<T extends { startTime: number }>(items: T[], now = Date.now()) {
  const groups: { title: string; data: T[] }[] = [];
  for (const item of items) {
    const title = dayHeader(Math.max(item.startTime, now), now);
    const last = groups.at(-1);
    if (last?.title === title) last.data.push(item);
    else groups.push({ title, data: [item] });
  }
  return groups;
}

/** "1 friend going", "3 friends going". */
export const friendsCount = (n: number) => `${n} ${n === 1 ? "friend" : "friends"} going`;

export function friendsLine(names: string[]) {
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} is going`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are going`;
  return `${names[0]}, ${names[1]} +${names.length - 2} going`;
}
