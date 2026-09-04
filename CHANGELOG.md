# Change Log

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