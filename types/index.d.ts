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
 * @typedef {(client: SanityClient, context: { cacheDir: string }) => boolean | Promise<boolean>} IsCacheStaleFn
 */
/**
 * @typedef {object} SanityLoaderConfig
 * @property {SanityClient} [client] - An existing, pre-configured Sanity client instance from `@sanity/client`.
 * @property {SanityClientConfig} [clientConfig] - Configuration object to create a new Sanity client if `client` is not provided.
 * @property {SanityLoaderPaths} paths - Paths configuration for queries, cache, and assets.
 * @property {boolean} [cacheEnabled=true] - Global kill switch for caching across all loaders. When `false`, skips all cache reads, writes, and staleness checks.
 * @property {IsCacheStaleFn} [isCacheStale] - Optional function to override the default cache invalidation logic.
 * @property {boolean} [invalidateCachePerCall=false] - If `false`, cache staleness is checked once on the first loader call. If `true`, it is checked on every call.
 * @property {boolean} [verbose=false] - Set to `true` to enable detailed logging.
 */
/**
 * @typedef {object} DefineLoaderOptions
 * @property {string} [queryName] - The name of the `.groq` file (without extension) in `paths.queries`. Required when caching is enabled.
 * @property {string} [query] - An inline GROQ query string. Use this instead of a `.groq` file.
 * @property {(result: any) => any | Promise<any>} [transform] - Function to process or reshape the data after it is fetched.
 * @property {boolean} [cacheEnabled=true] - Enable caching for this loader (requires `queryName` and top-level `cacheEnabled` to be `true`).
 * @property {string} [expectedVersion] - Version string to manually bust the cache if the data structure changes.
 */
/**
 * @typedef {object} SaveAssetOptions
 * @property {string} [filename] - Custom filename to save the asset as.
 */
/**
 * @typedef {object} SanityLoader
 * @property {SanityClient} client - The configured Sanity client instance.
 * @property {(options: DefineLoaderOptions) => () => Promise<any>} defineLoader - Defines a data loader for a specific query.
 * @property {(source: object) => ImageUrlBuilder} imageUrl - The Sanity image URL builder instance.
 * @property {{ fixPortableText: (...fields: Array<object>[]) => void, saveAsset: (url: string, options?: SaveAssetOptions) => Promise<string | null> }} utils - Utility functions.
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
     * - Global kill switch for caching across all loaders. When `false`, skips all cache reads, writes, and staleness checks.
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
    transform?: (result: any) => any | Promise<any>;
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
};
export type SanityLoader = {
    /**
     * - The configured Sanity client instance.
     */
    client: SanityClient;
    /**
     * - Defines a data loader for a specific query.
     */
    defineLoader: (options: DefineLoaderOptions) => () => Promise<any>;
    /**
     * - The Sanity image URL builder instance.
     */
    imageUrl: (source: object) => ImageUrlBuilder;
    /**
     * - Utility functions.
     */
    utils: {
        fixPortableText: (...fields: Array<object>[]) => void;
        saveAsset: (url: string, options?: SaveAssetOptions) => Promise<string | null>;
    };
    /**
     * - The resolved configuration object.
     */
    config: SanityLoaderConfig;
};
//# sourceMappingURL=index.d.ts.map