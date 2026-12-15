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
export function createSanityLoader(config: SanityLoaderConfig): SanityLoader;
export type SanityClient = import("@sanity/client").SanityClient;
export type SanityClientConfig = import("@sanity/client").ClientConfig;
export type ImageUrlBuilder = import("@sanity/image-url/lib/types/builder").ImageUrlBuilder;
export type SanityLoaderPaths = {
    /**
     * - Path to the directory containing `.groq` query files.
     */
    queries?: string;
    /**
     * - Path to the directory where cached Sanity data will be stored.
     */
    cache?: string;
    /**
     * - Path on the filesystem where downloaded assets should be saved.
     */
    assets?: string;
    /**
     * - The public URL path from which saved assets will be served.
     */
    assetsPublic?: string;
};
export type IsCacheStaleFn = (client: SanityClient, context: {
    cacheDir: string;
}) => boolean | Promise<boolean>;
export type TransformFn = (result: any) => any | Promise<any>;
export type LoaderRunFn = () => Promise<any>;
export type DefineLoaderFn = (options: DefineLoaderOptions) => LoaderRunFn;
export type ImageUrlFn = (source: object) => ImageUrlBuilder;
export type FixPortableTextFn = (...fields: Array<object>[]) => void;
export type SaveAssetFn = (url: string, options?: SaveAssetOptions) => Promise<string | null>;
export type ClearAssetsFn = (options?: ClearAssetsOptions) => Promise<number>;
export type GetSavedAssetsFn = () => Array<string>;
export type SanityLoaderConfig = {
    /**
     * - An existing, pre-configured Sanity client instance from `@sanity/client`.
     */
    client?: SanityClient;
    /**
     * - Configuration object to create a new Sanity client if `client` is not provided.
     */
    clientConfig?: SanityClientConfig;
    /**
     * - Paths configuration for queries, cache, and assets.
     */
    paths: SanityLoaderPaths;
    /**
     * - Global kill switch for caching across all loaders. When `false`, skips all cache reads, writes, and staleness checks, and causes `saveAsset()` to overwrite pre-existing files by default.
     */
    cacheEnabled?: boolean;
    /**
     * - Optional function to override the default cache invalidation logic.
     */
    isCacheStale?: IsCacheStaleFn;
    /**
     * - If `false`, cache staleness is checked once on the first loader call. If `true`, it is checked on every call.
     */
    invalidateCachePerCall?: boolean;
    /**
     * - If `true`, clears `paths.assets` once per loader instance (after Sanity responds and before transforming data), preserving entries in `preserveAssetFiles`.
     */
    clearAssetsOnStart?: boolean;
    /**
     * - Filenames/entries in `paths.assets` to keep when clearing assets. Defaults to `[".gitkeep"]`.
     */
    preserveAssetFiles?: Array<string>;
    /**
     * - Set to `true` to enable detailed logging.
     */
    verbose?: boolean;
};
export type DefineLoaderOptions = {
    /**
     * - The name of the `.groq` file (without extension) in `paths.queries`. Required when caching is enabled.
     */
    queryName?: string;
    /**
     * - An inline GROQ query string. Use this instead of a `.groq` file.
     */
    query?: string;
    /**
     * - Function to process or reshape the data after it is fetched.
     */
    transform?: TransformFn;
    /**
     * - Enable caching for this loader (requires `queryName` and top-level `cacheEnabled` to be `true`).
     */
    cacheEnabled?: boolean;
    /**
     * - Version string to manually bust the cache if the data structure changes.
     */
    expectedVersion?: string;
};
export type SaveAssetOptions = {
    /**
     * - Custom filename to save the asset as.
     */
    filename?: string;
    /**
     * - Force re-downloading even if the file already exists. Defaults to `!cacheEnabled`.
     */
    overwrite?: boolean;
};
export type ClearAssetsOptions = {
    /**
     * - Filenames/entries to keep when clearing `paths.assets`. Defaults to `preserveAssetFiles` from loader config.
     */
    preserve?: Array<string>;
};
export type SanityLoaderUtils = {
    /**
     * - Sanitizes portable text arrays by removing invalid blocks in-place.
     */
    fixPortableText: FixPortableTextFn;
    /**
     * - Downloads a remote asset locally and returns its public path.
     */
    saveAsset: SaveAssetFn;
    /**
     * - Clears downloaded files from `paths.assets` while preserving configured entries.
     */
    clearAssets: ClearAssetsFn;
    /**
     * - Returns public paths of assets saved or reused during the current run.
     */
    getSavedAssets: GetSavedAssetsFn;
};
export type SanityLoader = {
    /**
     * - The configured Sanity client instance.
     */
    client: SanityClient;
    /**
     * - Defines a data loader for a specific query.
     */
    defineLoader: DefineLoaderFn;
    /**
     * - The Sanity image URL builder instance.
     */
    imageUrl: ImageUrlFn;
    /**
     * - Utility functions.
     */
    utils: SanityLoaderUtils;
    /**
     * - The resolved configuration object.
     */
    config: SanityLoaderConfig;
};
//# sourceMappingURL=index.d.ts.map