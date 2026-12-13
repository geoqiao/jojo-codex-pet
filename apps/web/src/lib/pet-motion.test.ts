import assert from "node:assert/strict";
import { test } from "node:test";
import { loadStrip, MotionPlayer, motionStripUrl } from "./pet-motion";

const requests: string[] = [];
const failingUrls = new Set<string>();

class TestImage {
  src = "";

  async decode() {
    requests.push(this.src);
    if (failingUrls.has(this.src)) throw new DOMException("Image did not decode", "EncodingError");
  }
}

Object.assign(globalThis, {
  Image: TestImage,
  window: { setTimeout, clearTimeout }
});

test("a temporary failure retries once, shows the decoded URL, and shares the success", async () => {
  const url = motionStripUrl("temporary-failure", "idle");
  const retryUrl = `${url}?retry=1`;
  failingUrls.add(url);

  const layer = { style: {} } as HTMLElement;
  const player = new MotionPlayer(layer, "temporary-failure", [{ state: "idle" }]);
  const prefetch = loadStrip(url);
  const frame = player.showFirstFrame();

  assert.equal(await prefetch, retryUrl);
  assert.equal(await frame, true);
  assert.equal(layer.style.backgroundImage, `url(${retryUrl})`);
  assert.equal(await loadStrip(url), retryUrl);
  assert.deepEqual(requests.filter((request) => request.startsWith(url)), [url, retryUrl]);
});

test("persistent failure leaves static art visible, stops playback, and caps requests", async () => {
  const petId = "persistent-failure";
  const url = motionStripUrl(petId, "failed");
  const retryUrl = `${url}?retry=1`;
  failingUrls.add(url);
  failingUrls.add(retryUrl);

  const layer = { style: {} } as HTMLElement;
  let motionActive = true;
  const player = new MotionPlayer(layer, petId, [{ state: "idle" }], () => {
    motionActive = false;
  });
  assert.equal(await player.play(), true);
  assert.equal(await player.set([{ state: "failed" }]), false);
  assert.equal(motionActive, false);
  assert.equal(player.playing, false);
  assert.equal(layer.style.backgroundImage, `url(${motionStripUrl(petId, "idle")})`);
  assert.equal(await loadStrip(url), undefined);
  assert.deepEqual(requests.filter((request) => request.startsWith(url)), [url, retryUrl]);
});
