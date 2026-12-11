import type { RulesLocale } from '../Rules';
import MosaicTutorial from './MosaicTutorial';
import { practiceText } from './mosaic-practice-text';

export default function MosaicPractice({initialLocale='en'}:{initialLocale?:RulesLocale}) {
  return <MosaicTutorial initialLocale={initialLocale} practice={practiceText}/>;
}
