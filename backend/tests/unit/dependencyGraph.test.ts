import { describe, expect, it } from 'vitest';
import {
  computeDownstreamImpact,
  hasDependencyCycle,
  type GraphNode,
} from '../../src/modules/assets/dependencyGraph.js';

describe('dependencyGraph', () => {
  const baseNodes: GraphNode[] = [
    { id: 'ups-1', dependencyIds: [] },
    { id: 'cool-1', dependencyIds: ['ups-1'] },
    { id: 'net-1', dependencyIds: ['ups-1'] },
    { id: 'rack-1', dependencyIds: ['cool-1', 'ups-1', 'net-1'] },
    { id: 'rack-2', dependencyIds: ['cool-1', 'ups-1', 'net-1'] },
    { id: 'rack-3', dependencyIds: ['cool-1', 'ups-1', 'net-1'] },
    { id: 'rack-4', dependencyIds: ['cool-1', 'ups-1', 'net-1'] },
  ];

  it('rejects self-dependencies and direct/transitive cycles', () => {
    expect(hasDependencyCycle('cool-1', ['cool-1'], baseNodes)).toBe(true);
    expect(hasDependencyCycle('ups-1', ['cool-1'], baseNodes)).toBe(true);
    expect(hasDependencyCycle('ups-1', ['rack-1'], baseNodes)).toBe(true);
    expect(hasDependencyCycle('rack-1', ['cool-1', 'ups-1'], baseNodes)).toBe(false);
  });

  it('computes downstream impact for COOL-01 as RACK-01..04 at depth 1', () => {
    const impacted = computeDownstreamImpact('cool-1', baseNodes);
    expect(impacted).toEqual([
      { assetId: 'rack-1', depth: 1 },
      { assetId: 'rack-2', depth: 1 },
      { assetId: 'rack-3', depth: 1 },
      { assetId: 'rack-4', depth: 1 },
    ]);
  });

  it('handles defensive cycles in existing graph without infinite looping', () => {
    const cyclic: GraphNode[] = [
      { id: 'a', dependencyIds: ['b'] },
      { id: 'b', dependencyIds: ['a'] },
    ];
    const impacted = computeDownstreamImpact('a', cyclic);
    expect(impacted).toEqual([{ assetId: 'b', depth: 1 }]);
  });

  it('propagates NET-01 failure across Level 01, Level 02, and Level 03', () => {
    const v5Graph: GraphNode[] = [
      ...baseNodes,
      { id: 'ups-3', dependencyIds: [] },
      { id: 'cool-3', dependencyIds: ['ups-3'] },
      { id: 'net-3', dependencyIds: ['ups-3', 'net-1'] },
      { id: 'rack-9', dependencyIds: ['cool-3', 'ups-3', 'net-3'] },
      { id: 'rack-10', dependencyIds: ['cool-3', 'ups-3', 'net-3'] },
    ];
    const impacted = computeDownstreamImpact('net-1', v5Graph);
    expect(impacted).toEqual([
      { assetId: 'rack-1', depth: 1 },
      { assetId: 'rack-2', depth: 1 },
      { assetId: 'rack-3', depth: 1 },
      { assetId: 'rack-4', depth: 1 },
      { assetId: 'net-3', depth: 1 },
      { assetId: 'rack-9', depth: 2 },
      { assetId: 'rack-10', depth: 2 },
    ]);
  });
});
