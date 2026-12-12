// Loaded only on demand from nudity.web.ts (web), so TensorFlow.js stays out of the main bundle.
// Uses nsfwjs/core + only the small MobileNetV2 model (not the 33 MB InceptionV3 the default entry bundles).
import * as tf from '@tensorflow/tfjs';
import { load } from 'nsfwjs/core';
import { MobileNetV2Model } from 'nsfwjs/models/mobilenet_v2';

export async function loadNsfwModel() {
  await tf.ready();
  tf.enableProdMode();
  return load('MobileNetV2', { modelDefinitions: [MobileNetV2Model] });
}
