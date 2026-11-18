import deckLargeSingle from './borders/deck-lg-single.svg?url&no-inline';
import deckLargeDouble from './borders/deck-lg-double.svg?url&no-inline';
import deckSmallSingle from './borders/deck-sm-single.svg?url&no-inline';
import deckSmallDouble from './borders/deck-sm-double.svg?url&no-inline';
import deckSmallZero from './borders/deck-sm-zero.svg?url&no-inline';
import ownLargeSingle from './borders/your-card-lg-single.svg?url&no-inline';
import ownLargeDouble from './borders/your-card-lg-double.svg?url&no-inline';
import ownSmallSingle from './borders/your-card-sm-single.svg?url&no-inline';
import ownSmallDouble from './borders/your-card-sm-double.svg?url&no-inline';
import positions from './text-positions.json';

export const numericValues = ['0', '1', '2', '3', '5', '8', '13', '21', '34'] as const;
export type NumericValue = typeof numericValues[number];
export type NumericInput = NumericValue | 0 | 1 | 2 | 3 | 5 | 8 | 13 | 21 | 34;
export type ArtworkSize = 'lg' | 'sm';
export type ArtworkContext = 'deck' | 'your-card';

type TextPositions = { center: number[]; top: number[]; bottom: number[] };

export function artworkGeometry(value: NumericValue, size: ArtworkSize, context: ArtworkContext) {
  const double = value.length === 2;
  if (context === 'deck') {
    const small = size === 'sm';
    // Small zero has distinct original geometry; retain it without changing its footprint.
    const stroke = small ? (value === '0' ? 0.847458 : 0.850296) : 1;
    return {
      width: small ? 100 : 118, height: small ? 142 : 167,
      imageWidth: small ? 102 : 120, imageHeight: small ? 144 : 169,
      x: -stroke, y: small ? -(value === '0' ? 0.847412 : 0.850342) : -1,
      radius: 6, centerSize: small ? 34 : 48, cornerSize: small ? 20 : 24,
      border: small ? (double ? deckSmallDouble : value === '0' ? deckSmallZero : deckSmallSingle) : double ? deckLargeDouble : deckLargeSingle,
      text: positions[size][value] as TextPositions,
    };
  }

  const large = size === 'lg';
  const centerSize = large ? 56 : 48;
  const cornerSize = large ? 28 : 24;
  // Exact exported baselines for the numbered YourCard example (value 5).
  const reference: TextPositions = large
    ? { center: [52.9567, 120.777], top: [7.81787, 25.6816], bottom: [135.59, 199.255, 0.0175776, 22.4] }
    : { center: [44.5269, 102.076], top: [6.047, 21.9729], bottom: [115.418, 168.371, 0.300781, 19.2] };
  const valuePosition = positions.lg[value];
  const five = positions.lg['5'];
  // Apply the deck's measured per-value horizontal offsets at the YourCard font size.
  // Figma supplies only 5 in YourCard, so other values use this documented derivation.
  const text: TextPositions = {
    center: [reference.center[0] + (valuePosition.center[0] - five.center[0]) * centerSize / 48, reference.center[1]],
    top: [reference.top[0] + (valuePosition.top[0] - five.top[0]) * cornerSize / 24, reference.top[1]],
    bottom: [
      reference.bottom[0] + (valuePosition.bottom[0] - five.bottom[0]) * cornerSize / 24,
      reference.bottom[1],
      reference.bottom[2] + (valuePosition.bottom[2] - five.bottom[2]) * cornerSize / 24,
      reference.bottom[3],
    ],
  };
  return {
    width: large ? 140 : 120, height: large ? 200 : 170,
    imageWidth: large ? 143 : 121, imageHeight: large ? 203 : 172,
    x: large ? -1.19495 : (120 - 118.3) / 2 - 1.00964,
    y: large ? -1.19489 : (170 - 169) / 2 - 1.0097,
    radius: large ? 7.169491767883301 : 6,
    centerSize, cornerSize,
    border: large ? (double ? ownLargeDouble : ownLargeSingle) : double ? ownSmallDouble : ownSmallSingle,
    text,
  };
}
