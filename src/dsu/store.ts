export interface DsuStore {
  ensure(id: string): Promise<void>;
  getParent(id: string): Promise<string>;
  getRank(id: string): Promise<number>;
  setParent(id: string, parent: string): Promise<void>;
  setRank(id: string, rank: number): Promise<void>;
}
