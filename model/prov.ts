// Provenance, named after PROV-O (https://www.w3.org/TR/prov-o/). Used so far only to
// record what the generator made, from what, and who ran it.

/** prov:Entity: a thing with fixed aspects, such as a file at a commit. */
export interface Entity {
  type: 'Entity';
  id: string;
  wasGeneratedBy?: Activity['id'];
}

/** prov:Activity: something that happens over time and uses or makes entities. */
export interface Activity {
  type: 'Activity';
  id: string;
  used: Entity['id'][];
  wasAssociatedWith: Agent['id'][];
}

/** prov:Agent: something that bears responsibility for an activity. */
export interface Agent {
  type: 'Agent';
  id: string;
}
