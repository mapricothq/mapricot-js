# Releasing

Bump the version in `package.json`, following [semantic versioning](https://semver.org/), and merge it to `main`. When the new version, such as `0.2.0`, has no tag yet, the release workflow runs the live tests, publishes to npm with provenance, and creates the GitHub release `v0.2.0`. Merges that don't change the version release nothing.

If the release workflow fails, fix the cause and re-run it from the Actions tab.

The website's docs, guides, and demos load a fixed version of the client from jsDelivr, so they don't change when it releases. To move them to a new release, change `js` in the website's [`clients.json`](https://github.com/mapricothq/mapricot/blob/main/website/src/_data/clients.json), and update any examples the release breaks.

## Keeping up with the API

CI runs every Monday as well as on each push. Its `endpoints` job fails when [the API's OpenAPI description](https://api.mapricot.com/openapi.json) lists an endpoint this client has no method for, and its tests fail when a live response changes. Add or fix the method and its test, and release a new minor version. A new endpoint is added to every Mapricot SDK at the same time.

## One-time setup

- A repository secret or organization secret `MAPRICOT_KEY`: a server key with the `geocoding`, `places`, `routing`, and `ip-geolocation` scopes and a cap on requests per 30 days, used by the live tests.
- A `release` environment in this repository.
- On npmjs.com, the `mapricot` package with this repository's `release.yml` workflow and `release` environment as its trusted publisher.
