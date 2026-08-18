import type { Transaction } from 'sequelize';
import { DsuNode } from '../db/models/DsuNode';
import { DsuStore } from './store';

export class DbDsuStore implements DsuStore {
  constructor(private readonly transaction: Transaction) {}

  async ensure(id: string): Promise<void> {
    await DsuNode.findOrCreate({
      where: { id },
      defaults: { id, parent: id, rank: 0 },
      transaction: this.transaction,
    });
  }

  async getParent(id: string): Promise<string> {
    const node = await DsuNode.findByPk(id, {
      transaction: this.transaction,
      lock: this.transaction.LOCK.UPDATE,
    });
    if (!node) throw new Error(`dsu node not found: ${id}`);
    return node.parent;
  }

  async getRank(id: string): Promise<number> {
    const node = await DsuNode.findByPk(id, { transaction: this.transaction });
    if (!node) throw new Error(`dsu node not found: ${id}`);
    return node.rank;
  }

  async setParent(id: string, parent: string): Promise<void> {
    await DsuNode.update({ parent }, { where: { id }, transaction: this.transaction });
  }

  async setRank(id: string, rank: number): Promise<void> {
    await DsuNode.update({ rank }, { where: { id }, transaction: this.transaction });
  }
}
