import { AppMarker } from './AppMarker.js';
import { Exception } from './Exception.js';
import { Freeze } from './Freeze.js';
import { Outcome } from './Outcome.js';
import { Person } from './Person.js';
import { Vote } from './Vote.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Freeze: Freeze;
  Exception: Exception;
  Vote: Vote;
  Outcome: Outcome;
};

export const schema = [Person, AppMarker, Freeze, Exception, Vote, Outcome];
