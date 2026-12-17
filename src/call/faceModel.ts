// Loaded only on demand from face.web.ts (web), so TensorFlow.js stays out of the main bundle.
import * as tf from '@tensorflow/tfjs';
import { load } from '@tensorflow-models/blazeface';

export async function loadFaceModel() {
  await tf.ready();
  tf.enableProdMode();
  const base = typeof location !== 'undefined' ? `${location.origin}/app` : '';
  return load({ modelUrl: `${base}/models/blazeface/model.json`, maxFaces: 1, scoreThreshold: 0.75 });
}
