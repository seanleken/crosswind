export interface Airport {
  icao: string;
  iata: string;
  timeZone: string;
}

export interface TripLeg {
  flightNumber: string;
  origin: Airport;
  destination: Airport;
  /** ISO 8601, UTC. */
  departure: string;
  arrival: string;
  familyId: string;
  /** Null when the source only supports a family. */
  aircraftType: string | null;
}

export interface Duty {
  /** ISO 8601, UTC. */
  report: string;
  release: string;
  legs: TripLeg[];
}

export interface Trip {
  duties: Duty[];
}

export interface Base {
  code: string;
  /** Local time here decides which limits apply. */
  timeZone: string;
  airports: string[];
}

/** Timings an airline sets for itself, from its roster profile. */
export interface DutyTimes {
  reportBeforeDepartureMinutes: number;
  releaseAfterArrivalMinutes: number;
  minTurnaroundMinutes: number;
}
