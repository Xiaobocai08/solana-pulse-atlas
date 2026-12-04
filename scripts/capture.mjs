import { saveCapture } from '../src/data/store.mjs';
import { capture } from '../src/data/capture.mjs';
import { makeReader } from '../src/data/network.mjs';

try {
  const snapshot = await saveCapture(undefined, previous => {
    const read = makeReader();
    return capture(previous, async url => {
      const result = await read(url);
      console.log(result.source.capturedAt, new URL(url).pathname);
      return result;
    });
  });
  console.log(`${snapshot.capturedAt} UTC · ${snapshot.pools.length} pools · ${snapshot.tokens.length} tokens · ${Object.keys(snapshot.sources).length} source records`);
} catch (error) {
  console.error('Capture did not publish an edition. ' + error.message);
  process.exitCode = 1;
}
