import { pair } from "./fixtures.ts";
import { describeRostersFor } from "./roster-properties.ts";

// One file per base, so they run at the same time.
describeRostersFor(pair);
