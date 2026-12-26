import { describe, expect, it } from 'vitest';
import { supportedLocales } from './registry';
import { collectorText } from '../collector-text';
import { labyrinthText } from '../labyrinth-text';
import { deepvaultText } from '../deepvault-text';
import { watchtowerText } from '../watchtower-text';
import { inkRidgeText } from '../ink-and-ridge-text';
import { gildedBidText } from '../gilded-bid-text';
import { crownlandsText } from '../crownlands-text';
import { telegraphText } from '../telegraph-text';
import { railwrightText } from '../railwright-text';
import { millbrookText } from '../millbrook-text';
import { marketbellText } from '../marketbell-text';
import { ironbridgeText } from '../ironbridge-text';
import { lanternsText } from '../lanterns-text';
import { chaliceText } from '../chalice-text';
import { scriptoriumText } from '../scriptorium-text';
import { courtyardText } from '../courtyard-text';
import { beaconText } from '../beacon-text';
import { compassText } from '../compass-text';

const tables = [
  ['collector', collectorText],
  ['labyrinth', labyrinthText],
  ['deepvault', deepvaultText],
  ['watchtower', watchtowerText],
  ['ink-and-ridge', inkRidgeText],
  ['gilded-bid', gildedBidText],
  ['crownlands', crownlandsText],
  ['telegraph', telegraphText],
  ['railwright', railwrightText],
  ['millbrook', millbrookText],
  ['marketbell', marketbellText],
  ['ironbridge', ironbridgeText],
  ['lanterns', lanternsText],
  ['chalice', chaliceText],
  ['scriptorium', scriptoriumText],
  ['courtyard', courtyardText],
  ['beacon', beaconText],
  ['compass', compassText],
] as const;

describe('#13–#30 board 5-locale parity', () => {
  it('defines matching top-level keys for en/de/vi/fr/es in every text module', () => {
    for (const [name, dict] of tables) {
      const enKeys = Object.keys(dict.en).sort();
      for (const locale of supportedLocales) {
        expect(dict[locale], `${name}.${locale}`).toBeDefined();
        expect(Object.keys(dict[locale]).sort(), `${name}.${locale} keys`).toEqual(enKeys);
      }
    }
  });
});
