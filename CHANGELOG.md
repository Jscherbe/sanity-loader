# Change Log

## 1.0.7

- Add `utils.clearAssets(options)` and configurable `clearAssetsOnStart` (`false` by default) and `preserveAssetFiles` (`[".gitkeep"]` by default) options to prevent stale downloaded assets from accumulating in `paths.assets` while keeping specified files intact and avoiding clearing assets when Sanity is unreachable/offline.
- Update `utils.saveAsset(url, options)` to add an `overwrite` option (defaulting to `!cacheEnabled`) so stale local files with the same filename are refreshed when caching is disabled, while deduplicating concurrent and repeated same-run downloads of the same URL to prevent file corruption and redundant requests.
- Harden `utils.saveAsset()` downloads using `fetch` and atomic temporary-file writes (`pipeline` + `fs.move`) so non-200 HTTP responses or mid-stream failures no longer leave 0-byte or partial files on disk and HTTP redirects are followed.
- Add `utils.getSavedAssets()` to return public paths of assets saved or reused during the current run (reset on `clearAssets()`).

## 1.0.6

- Add options `cacheEnabled` on top level global kill switch for cache `createSanityLoader({ cacheEnabled: false }), defaults to true and will override individual settings in specific loaders

## 1.0.5

- Update default `isCacheStale` to account for deleted items in database (using count appended to timestamp of updated at). This should invalidate the local cache for the loader if the Sanity datasets have been updated since the last time it fetched or if the count of all items in the dataset has changed.

## 1.0.4

- Fix mistake introduced in 1.0.3 

## 1.0.3

- `saveAsset` | Add second argument for options and add option for "filename" to allow custom filename for saved asset. Also add check to make sure asset being requested (over http) gets correct 200 response code else throw error so we don't save things like not found pages being returned from web servers

## 1.0.2

- Cache should invalidate when 
- Setup cache invalidation to check if users groq query has changed, if so cache is invalid and the loader will fetch
- Setup tests that don't interfere with the manual tests (tests that relied on certain number of posts to be created)

## 1.0.1 

Change logging so it outputs logs for whether or not content was loaded from cache or fetched.