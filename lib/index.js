/**
 * @module @ulu/sanity-loader
 * @version 1.0.0
 * @description
 * A generic loader for Sanity content. It handles data fetching, caching, and asset management.
 */

import fs from "fs-extra";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { createClient } from "@sanity/client";
import createImageUrl from "@sanity/image-url";
import { fixPortableText } from "./utils.js";
import { loaderDefaults, defaultSanityLoaderOptions } from "./defaults.js";
import { log } from "./logger.js";

/**
 * @typedef {import("@sanity/client").SanityClient} SanityClient
 * @typedef {import("@sanity/client").ClientConfig} SanityClientConfig
 * @typedef {import("@sanity/image-url/lib/types/builder").ImageUrlBuilder} ImageUrlBuilder
 */

/**
 * @typedef {object} SanityLoaderPaths
 * @property {string} [queries] - Path to the directory containing `.groq` query files.
 * @property {string} [cache] - Path to the directory where cached Sanity data will be stored.
 * @property {string} [assets] - Path on the filesystem where downloaded assets should be saved.
 * @property {string} [assetsPublic] - The public URL path from which saved assets will be served.
 */

/**
 * @callback IsCacheStaleFn
 * @param {SanityClient} client - The Sanity client instance.
 * @param {{cacheDir: string}} context - The context object.
 * @returns {boolean|Promise<boolean>} True if the cache is stale.
 */

/**
 * @callback TransformFn
 * @param {any} result - The raw query result from Sanity.
 * @returns {any|Promise<any>} The transformed data.
 */

/**
 * @callback LoaderRunFn
 * @returns {Promise<any>} The fetched (and optionally transformed) data.
 */

/**
 * @callback DefineLoaderFn
 * @param {DefineLoaderOptions} options - The loader options.
 * @returns {LoaderRunFn} An async function that executes the loader and returns the transformed data.
 */

/**
 * @callback ImageUrlFn
 * @param {object} source - The Sanity image source object.
 * @returns {ImageUrlBuilder} The Sanity image URL builder instance.
 */

/**
 * @callback FixPortableTextFn
 * @param {...Array<object>} fields - One or more portable text arrays to sanitize in-place.
 * @returns {void}
 */

/**
 * @callback SaveAssetFn
 * @param {string} url - The URL of the asset to download.
 * @param {SaveAssetOptions} [options] - Optional asset saving options.
 * @returns {Promise<string|null>} A promise that resolves with the public path of the saved asset.
 */

/**
 * @callback ClearAssetsFn
 * @param {ClearAssetsOptions} [options] - Optional asset clearing options.
 * @returns {Promise<number>} A promise that resolves with the number of removed entries.
 */

/**
 * @callback GetSavedAssetsFn
 * @returns {Array<string>} An array of public paths for assets saved or reused during the current run.
 */

/**
 * @typedef {object} SanityLoaderConfig
 * @property {SanityClient} [client] - An existing, pre-configured Sanity client instance from `@sanity/client`.
 * @property {SanityClientConfig} [clientConfig] - Configuration object to create a new Sanity client if `client` is not provided.
 * @property {SanityLoaderPaths} paths - Paths configuration for queries, cache, and assets.
 * @property {boolean} [cacheEnabled=true] - Global kill switch for caching across all loaders. When `false`, skips all cache reads, writes, and staleness checks, and causes `saveAsset()` to overwrite pre-existing files by default.
 * @property {IsCacheStaleFn} [isCacheStale] - Optional function to override the default cache invalidation logic.
 * @property {boolean} [invalidateCachePerCall=false] - If `false`, cache staleness is checked once on the first loader call. If `true`, it is checked on every call.
 * @property {boolean} [clearAssetsOnStart=false] - If `true`, clears `paths.assets` once per loader instance (after Sanity responds and before transforming data), preserving entries in `preserveAssetFiles`.
 * @property {Array<string>} [preserveAssetFiles] - Filenames/entries in `paths.assets` to keep when clearing assets. Defaults to `[".gitkeep"]`.
 * @property {boolean} [verbose=false] - Set to `true` to enable detailed logging.
 */

/**
 * @typedef {object} DefineLoaderOptions
 * @property {string} [queryName] - The name of the `.groq` file (without extension) in `paths.queries`. Required when caching is enabled.
 * @property {string} [query] - An inline GROQ query string. Use this instead of a `.groq` file.
 * @property {TransformFn} [transform] - Function to process or reshape the data after it is fetched.
 * @property {boolean} [cacheEnabled=true] - Enable caching for this loader (requires `queryName` and top-level `cacheEnabled` to be `true`).
 * @property {string} [expectedVersion] - Version string to manually bust the cache if the data structure changes.
 */

/**
 * @typedef {object} SaveAssetOptions
 * @property {string} [filename] - Custom filename to save the asset as.
 * @property {boolean} [overwrite] - Force re-downloading even if the file already exists. Defaults to `!cacheEnabled`.
 */

/**
 * @typedef {object} ClearAssetsOptions
 * @property {Array<string>} [preserve] - Filenames/entries to keep when clearing `paths.assets`. Defaults to `preserveAssetFiles` from loader config.
 */

/**
 * @typedef {object} SanityLoaderUtils
 * @property {FixPortableTextFn} fixPortableText - Sanitizes portable text arrays by removing invalid blocks in-place.
 * @property {SaveAssetFn} saveAsset - Downloads a remote asset locally and returns its public path.
 * @property {ClearAssetsFn} clearAssets - Clears downloaded files from `paths.assets` while preserving configured entries.
 * @property {GetSavedAssetsFn} getSavedAssets - Returns public paths of assets saved or reused during the current run.
 */

/**
 * @typedef {object} SanityLoader
 * @property {SanityClient} client - The configured Sanity client instance.
 * @property {DefineLoaderFn} defineLoader - Defines a data loader for a specific query.
 * @property {ImageUrlFn} imageUrl - The Sanity image URL builder instance.
 * @property {SanityLoaderUtils} utils - Utility functions.
 * @property {SanityLoaderConfig} config - The resolved configuration object.
 */

/**
 * Creates the main Sanity Loader instance.
 * @param {SanityLoaderConfig} config - The configuration object.
 * @returns {SanityLoader} The Sanity Loader instance.
 */
export function createSanityLoader(config) {
  const settings = { ...defaultSanityLoaderOptions, ...config };

  const {
    client: clientInstance,
    clientConfig,
    paths: pathConfig,
    verbose,
    cacheEnabled: globalCacheEnabled,
    invalidateCachePerCall,
    clearAssetsOnStart
  } = settings;

  const preserveAssetFiles = Array.isArray(settings.preserveAssetFiles)
    ? settings.preserveAssetFiles
    : defaultSanityLoaderOptions.preserveAssetFiles;

  const isCacheStaleFn = settings.isCacheStale || defaultSanityLoaderOptions.isCacheStale;

  if ((!clientInstance && !clientConfig) || !pathConfig) {
    throw new Error("Configuration requires `paths` and either a `client` instance or a `clientConfig` object.");
  }

  const cacheDir = pathConfig.cache || path.join(process.cwd(), "node_modules", ".@ulu-cache-vite-virtual-modules-sanity-loader");

  const client = clientInstance || createClient(clientConfig);
  const imageUrlBuilder = createImageUrl(client);

  let onStartStaleState = null; // null | boolean
  let onStartCheckPromise = null;
  let clearAssetsPromise = null;
  const savedAssets = new Set();
  const downloadedInRun = new Map();
  const pendingDownloads = new Map();

  async function getStaleState() {
    if (invalidateCachePerCall) {
      return Promise.resolve(isCacheStaleFn(client, { cacheDir }));
    }

    // "on-start" logic (default)
    if (onStartStaleState !== null) {
      return onStartStaleState;
    }

    if (onStartCheckPromise) {
      return onStartCheckPromise;
    }

    onStartCheckPromise = Promise.resolve(isCacheStaleFn(client, { cacheDir })).then(isStale => {
      onStartStaleState = isStale;
      onStartCheckPromise = null;
      return isStale;
    });

    return onStartCheckPromise;
  }
  
  /**
   * Executes a GROQ query against the Sanity API.
   * @param {string} query - The GROQ query to execute.
   * @returns {Promise<any>} A promise that resolves with the query result.
   */
  async function fetch(query) {
    if (!query) {
      throw new Error("API: Incorrect query passed to fetch");
    }
    return client.fetch(query);
  }

  /**
   * Reads a .groq query from the filesystem.
   * @param {string} queryName - The name of the query file (without extension).
   * @returns {string} The content of the query file.
   */
  function getQuery(queryName) {
    if (!queryName) {
      throw new Error("API: getQuery requires a queryName");
    }
    const filepath = path.join(pathConfig.queries, `${queryName}.groq`);

    if (fs.existsSync(filepath)) {
      return fs.readFileSync(filepath).toString();
    } else {
      throw new Error(`API: Unable to get query file ${queryName} at ${filepath}`);
    }
  }

  /**
   * Gets the full filesystem path for a cached query result.
   * @param {string} queryName - The name of the query.
   * @returns {string} The absolute path to the cache file.
   */
  function getCacheFilepath(queryName) {
    return path.join(cacheDir, `${queryName}.json`);
  }

  /**
   * Writes a query result to the cache.
   * @param {any} result - The result from the Sanity fetch.
   * @param {string} queryName - The name of the query to cache.
   * @param {string} [expectedVersion] - The cache version.
   * @param {string} query - The GROQ query string.
   */
  function cacheResult(result, queryName, expectedVersion, query) {
    const data = { result, version: expectedVersion, query };
    const filepath = getCacheFilepath(queryName);
    try {
      fs.ensureDirSync(path.dirname(filepath));
      fs.writeFileSync(filepath, JSON.stringify(data));
    } catch (err) {
      log.error(err);
    }
  }

  /**
   * Loads a query result from the cache if it exists and the version matches.
   * @param {string} queryName - The name of the query to load.
   * @param {string} [expectedVersion] - The expected cache version.
   * @param {boolean} isStale - Whether the cache is considered stale.
   * @param {string} currentQuery - The current GROQ query string.
   * @returns {any|null} The cached result, or null if not found or version mismatch.
   */
  function loadFromCache(queryName, expectedVersion, isStale, currentQuery) {
    const filepath = getCacheFilepath(queryName);
    if (fs.existsSync(filepath)) {
      // If content is stale, don't even bother reading the file.
      if (isStale) return null;

      const file = fs.readFileSync(filepath);
      try {
        const { result, version, query: cachedQuery } = JSON.parse(file.toString());
        // If the query has changed, invalidate the cache.
        if (currentQuery !== cachedQuery) {
          return null;
        }
        // If using manual versioning, it's the only thing that matters.
        if (expectedVersion) {
          return version === expectedVersion ? result : null;
        }
        // If not stale and not manually versioned, we can trust the cache.
        return result;
      } catch (err) {
        log.error(err);
      }
    }
    return null;
  }

  /**
   * Clears downloaded files from `paths.assets` while preserving specified entries.
   * @param {ClearAssetsOptions} [options] - Optional asset clearing options.
   * @returns {Promise<number>} Number of removed entries.
   */
  async function clearAssets({ preserve = preserveAssetFiles } = {}) {
    savedAssets.clear();
    downloadedInRun.clear();

    if (!pathConfig.assets || !(await fs.pathExists(pathConfig.assets))) {
      return 0;
    }

    const preserveSet = new Set(preserve);
    const entries = await fs.readdir(pathConfig.assets);
    const toRemove = entries.filter(entry => !preserveSet.has(entry));

    await Promise.all(
      toRemove.map(entry => fs.remove(path.join(pathConfig.assets, entry)))
    );

    if (verbose) {
      log.log(`Cleared ${ toRemove.length } entries from ${ pathConfig.assets }`);
    }

    return toRemove.length;
  }

  /**
   * Ensures `paths.assets` is cleared once per loader instance when `clearAssetsOnStart` is enabled.
   * @returns {Promise<number>} Number of removed entries.
   */
  function ensureAssetsCleared() {
    if (!clearAssetsOnStart) {
      return Promise.resolve(0);
    }

    if (!clearAssetsPromise) {
      clearAssetsPromise = clearAssets().catch((err) => {
        clearAssetsPromise = null;
        throw err;
      });
    }

    return clearAssetsPromise;
  }

  /**
   * Returns public paths of assets saved or reused during the current run.
   * @returns {Array<string>} Array of public asset paths.
   */
  function getSavedAssets() {
    return Array.from(savedAssets);
  }

  /**
   * Downloads an asset from a URL, saves it locally, and returns the public path.
   * @param {string} url - The URL of the asset to download.
   * @param {SaveAssetOptions} [options] - Optional asset saving options.
   * @returns {Promise<string|null>} A promise that resolves with the public path of the saved asset.
   */
  async function saveAsset(url, options = {}) {
    if (!url) return null;

    if (!pathConfig.assets) {
      throw new Error("saveAsset: `paths.assets` must be configured.");
    }

    await ensureAssetsCleared();

    const hasExplicitOverwrite = typeof options.overwrite === "boolean";
    const {
      filename = path.basename(new URL(url).pathname),
      overwrite = !globalCacheEnabled
    } = options;
    const localPath = path.join(pathConfig.assets, filename);
    const publicPath = `${ pathConfig.assetsPublic }/${ filename }`;

    // Deduplicate concurrent downloads for the same target path and URL
    // unless caller explicitly forces an overwrite.
    const inflight = pendingDownloads.get(localPath);
    if (inflight && inflight.url === url && !(hasExplicitOverwrite && overwrite)) {
      return inflight.promise;
    }

    if (!overwrite) {
      if (inflight) {
        await inflight.promise.catch(() => {});
      }
      if (await fs.pathExists(localPath)) {
        savedAssets.add(publicPath);
        return publicPath;
      }
    } else if (!hasExplicitOverwrite) {
      // When overwriting by default (cacheEnabled: false), avoid re-downloading
      // the same URL to the same path multiple times within a single run.
      if (downloadedInRun.get(localPath) === url && (await fs.pathExists(localPath))) {
        savedAssets.add(publicPath);
        return publicPath;
      }
    }

    // Re-check in-flight downloads after async existence checks to prevent duplicate writes.
    const currentInflight = pendingDownloads.get(localPath);
    if (currentInflight && currentInflight.url === url && !(hasExplicitOverwrite && overwrite)) {
      return currentInflight.promise;
    }

    const previous = currentInflight;
    const downloadPromise = (async () => {
      if (previous) {
        await previous.promise.catch(() => {});
      }

      let response;
      try {
        response = await globalThis.fetch(url);
      } catch (err) {
        log.error(`Error downloading ${ filename }: ${ err.message }`);
        throw err;
      }

      // Check response was successful (so we don't save a html page not found for an image/etc)
      if (response.status !== 200 || !response.body) {
        if (response.body) {
          await response.body.cancel().catch(() => {});
        }
        throw new Error(`Failed to download ${ filename }: HTTP Status ${ response.status }`);
      }

      await fs.ensureDir(path.dirname(localPath));
      const tempPath = `${ localPath }.${ process.pid }.${ Date.now() }.${ Math.random().toString(36).slice(2) }.tmp`;

      try {
        await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(tempPath));
        await fs.move(tempPath, localPath, { overwrite: true });
      } catch (err) {
        await fs.remove(tempPath).catch(() => {});
        log.error(`Error downloading ${ filename }: ${ err.message }`);
        throw err;
      }

      downloadedInRun.set(localPath, url);
      savedAssets.add(publicPath);
      if (verbose) log.log(`Downloaded ${ filename }`);
      return publicPath;
    })();

    const entry = { url, promise: downloadPromise };
    pendingDownloads.set(localPath, entry);

    try {
      return await downloadPromise;
    } finally {
      if (pendingDownloads.get(localPath) === entry) {
        pendingDownloads.delete(localPath);
      }
    }
  }

  /**
   * Defines a loader for a specific query, handling caching, fetching, and transformation.
   * @param {DefineLoaderOptions} options - The loader options.
   * @returns {LoaderRunFn} An async function that executes the loader and returns the transformed data.
   */
  function defineLoader(options) {
    const loaderConfig = { ...loaderDefaults, ...options };
    const { query, queryName, transform, cacheEnabled: loaderCacheEnabled, expectedVersion } = loaderConfig;
    const cacheEnabled = Boolean(globalCacheEnabled && loaderCacheEnabled);

    return async function run() {
      try {
        if (cacheEnabled && !queryName) {
          throw new Error("defineLoader: `queryName` is required for caching.");
        }

        let isStale = true;
        if (cacheEnabled) {
          isStale = await getStaleState();
          if (isStale && verbose) {
            log.log(`Cache is stale for query (${queryName})`);
          }
        }
        
        let result;

        const queryString = query || (queryName ? getQuery(queryName) : null);
        if (!queryString) {
          throw new Error("defineLoader: `query` or `queryName` must be provided.");
        }

        const cache = cacheEnabled ? loadFromCache(queryName, expectedVersion, isStale, queryString) : null;

        if (cache) {
          log.log(`Loaded query (${queryName}) data from cache`);
          result = cache;
        } else {
          log.log(`Fetching fresh data for query (${queryName})`);
          result = await fetch(queryString);
          if (cacheEnabled) {
            cacheResult(result, queryName, expectedVersion, queryString);
          }
        }

        await ensureAssetsCleared();

        return transform ? await transform(result) : result;

      } catch (error) {
        log.error(queryName, error.toString());
        throw error;
      }
    };
  }

  return {
    client,
    defineLoader,
    imageUrl: (source) => imageUrlBuilder.image(source),
    utils: {
      fixPortableText,
      saveAsset,
      clearAssets,
      getSavedAssets
    },
    config: settings
  };
}
