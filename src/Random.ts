type u32 = number & { readonly __tag: unique symbol };
type Seed = [number, number, number, number] & { readonly __tag: unique symbol };
type PRNG = (seed: Seed) => () => u32;

namespace seeder {
  // Source - https://stackoverflow.com/a/47593316
  // Posted by bryc, modified by community. See post 'Timeline' for change history
  // Retrieved 2026-03-08, License - CC BY-SA 4.0
  export function cyrb128(str: string): Seed {
    let h1 = 1779033703,
      h2 = 3144134277,
      h3 = 1013904242,
      h4 = 2773480762;
    for (let i = 0, k; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    ((h1 ^= h2 ^ h3 ^ h4), (h2 ^= h1), (h3 ^= h1), (h4 ^= h1));
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0] as Seed;
  }
  // Side note: Only designed & tested for seed generation,
  // may be suboptimal as a general 128-bit hash.
}
type Seeder = typeof seeder.cyrb128;

namespace prng {
  // Source - https://stackoverflow.com/a/47593316
  // Posted by bryc, modified by community. See post 'Timeline' for change history
  // Retrieved 2026-03-08, License - CC BY-SA 4.0
  export function sfc32(seed: Seed): () => u32 {
    let [a, b, c, d] = seed;
    return function () {
      a |= 0;
      b |= 0;
      c |= 0;
      d |= 0;
      let t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      return (t >>> 0) as u32;
    };
  }

  // Source - https://stackoverflow.com/a/47593316
  // Posted by bryc, modified by community. See post 'Timeline' for change history
  // Retrieved 2026-03-08, License - CC BY-SA 4.0
  export function xoshiro128ss(seed: Seed) {
    let [a, b, c, d] = seed;
    return function () {
      let t = b << 9,
        r = b * 5;
      r = ((r << 7) | (r >>> 25)) * 9;
      c ^= a;
      d ^= b;
      b ^= c;
      a ^= d;
      c ^= t;
      d = (d << 11) | (d >>> 21);
      return (r >>> 0) as u32;
    };
  }
}

const DEFAULT_SEEDER: Seeder = seeder.cyrb128;
const DEFAULT_PRNG: PRNG = prng.xoshiro128ss;

class Random {
  readonly seed: Seed;
  readonly randomU32: () => u32;

  constructor(seed?: Seed, rng: PRNG = DEFAULT_PRNG) {
    if (seed == undefined) {
      seed = [Math.random(), Math.random(), Math.random(), Math.random()] as Seed;
    }
    this.seed = seed;
    this.randomU32 = rng(seed);
  }

  static withSeeder<T>(
    obj: T,
    {
      serializer = JSON.stringify,
      seeder = DEFAULT_SEEDER,
      rng = DEFAULT_PRNG,
    }: { serializer?: (_: T) => string; seeder?: Seeder; rng?: PRNG },
  ): Random {
    let serialized = serializer(obj);
    let seed = seeder(serialized);
    return new Random(seed, rng);
  }

  public random(): number {
    return this.randomU32() / 4_294_967_296;
  }

  public choice<T>(list: Array<T>): T {
    if (list.length == 0) {
      throw "List is empty; cannot select a random element";
    }
    return list[Math.floor(this.random() * list.length)]!;
  }

  public *choices<T>(list: Array<T>, k: number): Generator<T> {
    for (let i = 0; i < k; i++) {
      yield list[Math.floor(this.random() * list.length)]!;
    }
  }

  public sample<T>(list: Array<T>, k: number): Array<T> {
    if (k > list.length) {
      throw "sample size is larger than list size";
    }
    let copy = [...list];
    let result: Array<T> = [];
    for (let i = 0; i < k; i++) {
      let idx = Math.floor(this.random() * copy.length);
      result.push(copy[idx]!);
      copy.splice(idx, 1);
    }
    return result;
  }
}

/**
 * Returns a random number between [0, 1) based on the provided `seed`, which may
 * be any JSON-serializable object.
 *
 * The `xoshiro128ss` algorithm is used for pseudorandom number generation. This may be customized using the
 * `Random` class directly.
 */
function quickRandom(seed: any): number {
  return Random.withSeeder(seed, {rng: prng.xoshiro128ss}).random();
}
