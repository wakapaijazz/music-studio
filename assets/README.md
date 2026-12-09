# Ear-training audio

`piano-mp42/` contains the original AAC recordings from [Splendid Grand Piano](https://github.com/smpldsnds/sfzinstruments-splendid-grand-piano/tree/009793ebf849aee57f9a213aeaf8f2d1e2178f4f/samples). AKAI released the recordings into the [public domain](https://sfzinstruments.github.io/pianos/splendid_grand_piano/).

The files are remuxed with the `mp42` brand, without re-encoding. We retain the original `smplr` velocity layers, sample roots, and key ranges, but ship only the recordings reachable by the ear-training courses and audio test. The `smplr` module is pinned to 0.24.0 and is served locally; only its source map reference is omitted. See the [MIT notice](vendor/NOTICE.txt).

To rebuild the files, run `node --use-system-ca scripts/prepare-piano.mjs` with Node.js 24 and FFmpeg. The script verifies the original sampler checksum, the new container brand, and exact PCM equality for each recording. `node --test tests/ear-samples.test.mjs` checks sample coverage against the current exercise definitions.

For local browser testing, serve the repository over HTTP so the browser can import the local sampler and fetch the recordings.
