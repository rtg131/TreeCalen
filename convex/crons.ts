import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("run due Stanford feeds", { minutes: 5 }, internal.ingest.runDue, {});
crons.interval("refresh students' own calendars", { minutes: 10 }, internal.myCalendars.syncDue, {});
crons.daily("move demo past events forward (DEMO_SIGN_IN only)", { hourUTC: 11, minuteUTC: 0 }, internal.demo.refresh, {});

export default crons;
