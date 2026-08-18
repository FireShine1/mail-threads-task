export interface LinkedMessage {
  externalId: string;
  inReplyTo: string | null;
  references: string[];
}
