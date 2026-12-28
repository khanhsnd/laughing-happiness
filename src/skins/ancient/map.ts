import type { MapSkin } from '../types';
import * as P from './props';

const rust = ['3d0f10', '6e1a17', 'a32c1e', 'cf4a2a'], ochre = ['4a2f1c', '6e4526', 'b98a54', 'c0922f'], olive = ['1c2216', '303a20', '4c5530', '717a44'];
const violet = ['2a1c33', '4b3455', '775a7c', 'a98aa5'], teal = ['10262a', '1b4244', '2e6660', '4f8f80'];
export const map: MapSkin = {
  ground: { mountain: ['303a20', '4a2f1c', '4c5530', '4c5530', '717a44', '6e4526', '717a44', '8a6a22'], deep: ['0c1c20', '10262a', '1b4244', '1b4244', '1f2c4a', '2e6660', '1b4244', '4b3455'], road: ['2a2126', '3d2f30', '55504e', '55504e', '6e4526', '807a70', '807a70', 'aca491'],
    bed: ['0c1c20', '10262a', '1b4244', '3d2f30', '1b4244', '55504e', '4a2f1c', '55504e'], cliff: ['2b1d14', '4a2f1c', '6e4526', '55504e', '4a2f1c', '807a70', '3d2f30', '94623a'],
    base: [['2b1d14', '3d2f30', '4a2f1c', '55504e', '6e4526', '807a70', '94623a', 'b98a54'], ['10262a', '1b4244', '1b4244', '2e6660', '33496f', '2e6660', '4f8f80', '86bda6']] },
  water: ['11172b', '1b4244', '2e6660', '86bda6', 'c0dfc8'],
  woods: {
    mountain: [P.autumnTree(1, rust), P.autumnTree(2, ochre), P.autumnTree(3, olive), P.autumnTree(4, ['4a2f1c', '6e4526', '94623a', 'b98a54']), P.pine(1), P.pine(2), P.pine(3), P.boulder(1), P.deadTree(1), P.ruin(1, false)],
    deep: [P.coralTree(1, violet), P.coralTree(2, teal), P.tableCoral(1), P.tableCoral(2), P.tableCoral(3), P.kelp(1), P.kelp(2), P.boulder(3, ['10262a', '1b4244', '2e6660', '1f2c4a'], '4f8f80'), P.ruin(2, true)],
    river: [P.boulder(4), P.boulder(5, ['3d2f30', '55504e', '807a70', '4a2f1c'], '303a20'), P.deadTree(2), P.kelp(3), P.ruin(3, true)],
  },
  litter: {
    mountain: [P.tuft(1, olive), P.tuft(2, ['303a20', '4c5530', 'b98a54'], 9), P.tuft(5, ['4a2f1c', '94623a'], 6), P.pebbles(1, ['55504e', '807a70', '3d2f30']), P.pebbles(2, ['4a2f1c', '6e4526'])],
    deep: [P.tuft(3, teal), P.tuft(4, violet, 6), P.pebbles(3, ['1b4244', '2e6660', '33496f']), P.tuft(7, ['1b4244', '4f8f80', '86bda6'], 10)],
    river: [P.lily(1), P.lily(2), P.pebbles(4, ['55504e', '3d2f30', '1b4244']), P.tuft(6, ['303a20', '4c5530', '9ba066'], 11)],
  },
  ambient: { day: [1.18, 1.12, 1.02], night: [0.78, 0.86, 1.12] },
  mood: { mountain: [1.42, 1.34, 1.14], deep: [0.86, 0.98, 1.12] }, haze: 0.3,
};
