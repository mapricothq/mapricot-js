export interface Attribution {
  source: string;
  text: string;
  url: string;
}

export interface Address {
  houseNumber?: string;
  street?: string;
  postalCode?: string;
  locality?: string;
  region?: string;
  regionCode?: string;
  country?: string;
  countryCode?: string;
}

export interface Place {
  /** Missing on an estimated address, which isn't a stored place. */
  id?: string;
  type: string;
  name: string;
  label: string;
  lat: number;
  lon: number;
  address?: Address;
  categories?: string[];
  phones?: string[];
  websites?: string[];
  socials?: string[];
  brand?: string;
  /** OpenStreetMap's `opening_hours` syntax, such as `Mo-Fr 08:00-18:00`. */
  openingHours?: string;
  distanceMeters?: number;
  /** True for an address estimated between the known house numbers on either side of it on its street. */
  interpolated?: boolean;
  source: string;
}

export interface Places {
  results: Place[];
  attribution: Attribution[];
}

/** An address in parts, such as a spreadsheet's columns, which search takes in place of free text. */
export interface AddressParts {
  /** The street line: house number, street, and any unit or building. */
  address?: string;
  /** The town or city. */
  locality?: string;
  county?: string;
  /** The state, province, or region. */
  region?: string;
  postalCode?: string;
}

/** A search's parameters: `q`, or an address in parts, with the options. */
export interface SearchQuery extends AddressParts {
  q?: string;
  focus?: Point;
  country?: string | string[];
  limit?: number;
  lang?: string;
}

/** One search's answer in a batch: results and attribution, or the error the search would get on its own, unbilled. */
export interface SearchResponse {
  results?: Place[];
  attribution?: Attribution[];
  error?: { code: string; message: string };
}

export interface SearchBatch {
  /** One per query, in the queries' order. */
  responses: SearchResponse[];
}

export interface PlaceResult {
  result: Place & { id: string };
  attribution: Attribution[];
}

/** Valhalla's costing options for the mode, named in camelCase, such as `{ useTolls: 0 }`. See https://mapricot.com/docs/routing/#costing-options. */
export type Costing = Record<string, number | boolean | string>;

export interface Leg {
  distanceMeters: number;
  durationSeconds: number;
  /** Turn-by-turn directions, in order, when the route was asked for with `steps: true`. The last step is the arrival. */
  steps?: Step[];
}

/** One maneuver, and the stretch from it to the next. */
export interface Step {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  /** Where the maneuver is, on the route's path. */
  lat: number;
  lon: number;
}

export interface Route {
  /** From `routing.optimize` only: the indexes of the waypoints you sent, in the order the route visits them. */
  waypointOrder?: number[];
  distanceMeters: number;
  durationSeconds: number;
  /** Encoded polyline, with five decimal places unless `geometries` was `polyline6`. Absent for `geojson`. */
  polyline?: string;
  /** The path as GeoJSON, when `geometries` was `geojson`. */
  geometry?: LineString;
  legs: Leg[];
}

export interface LineString {
  type: "LineString";
  /** [longitude, latitude] pairs. */
  coordinates: [number, number][];
}

export interface Routes {
  routes: Route[];
  attribution?: Attribution[];
}

export interface Isochrone {
  type: "Feature";
  properties: { minutes: number };
  /** [longitude, latitude] rings, as GeoJSON. */
  geometry: { type: "Polygon"; coordinates: [number, number][][] } | { type: "MultiPolygon"; coordinates: [number, number][][][] };
}

export interface Isochrones {
  type: "FeatureCollection";
  /** One area per time, largest first. Empty when there is no road near the location. */
  features: Isochrone[];
  attribution?: Attribution[];
}

export interface IpLocation {
  ip: string;
  found: boolean;
  continentCode?: string;
  countryCode?: string;
  countryName?: string;
  regionCode?: string;
  regionName?: string;
  city?: string;
  location?: Point;
  source: string;
  attributionUrl: string;
  licenseUrl: string;
  datasetRelease: string;
}

export interface Account {
  id: string;
  name: string;
  status: string;
  createdAt: string;
}

export interface Point {
  lat: number;
  lon: number;
}

export interface RequestOptions {
  /** Cancels the request, such as one for text that has since changed. */
  signal?: AbortSignal;
}

export interface SearchOptions extends RequestOptions {
  focus?: Point;
  country?: string | string[];
  limit?: number;
  lang?: string;
}

export interface ReverseOptions extends RequestOptions {
  limit?: number;
  lang?: string;
}

export interface NearbyOptions extends RequestOptions {
  category?: string | string[];
  radius?: number;
  limit?: number;
  lang?: string;
}

export interface PlaceOptions extends RequestOptions {
  lang?: string;
}

export interface RouteOptions extends RequestOptions {
  mode?: "drive" | "walk" | "bicycle";
  geometries?: "polyline" | "polyline6" | "geojson";
  steps?: boolean;
  lang?: string;
  costing?: Costing;
}

export interface IsochroneQuery extends RequestOptions {
  location: Point;
  /** 1 to 4 times, each 1 to 60 minutes. */
  minutes: number[];
  mode?: "drive" | "walk" | "bicycle";
  costing?: Costing;
  generalize?: number;
}

export interface ClientOptions {
  apiKey: string;
  baseUrl?: string;
  /** Milliseconds per attempt. */
  timeout?: number;
  /** Retries for 503 and for 429 with too many requests in progress. */
  maxRetries?: number;
}

export class MapricotError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;

  constructor(status: number, code: string, message: string, requestId: string | null) {
    super(message);
    this.name = "MapricotError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

type Params = Record<string, string | number | string[] | Point | undefined>;

export class Mapricot {
  readonly #apiKey: string;
  readonly #baseUrl: string;
  readonly #timeout: number;
  readonly #maxRetries: number;

  constructor(options: ClientOptions) {
    if (!options?.apiKey) throw new Error("Pass apiKey, a Mapricot key.");
    this.#apiKey = options.apiKey;
    this.#baseUrl = (options.baseUrl ?? "https://api.mapricot.com").replace(/\/+$/, "");
    this.#timeout = options.timeout ?? 30_000;
    this.#maxRetries = options.maxRetries ?? 2;
  }

  readonly geocoding = {
    /** Find addresses and places matching free text, or an address given in parts in one object with the options. */
    search: (query: string | (SearchQuery & RequestOptions), options: SearchOptions = {}): Promise<Places> => {
      const { signal, ...params } = { ...(typeof query === "string" ? { q: query } : query), ...options };
      return this.#request("GET", "/geocoding/v1/search", params, signal);
    },

    /** Run up to 100 searches in one request. Each completed search is billed as one request. */
    searchBatch: (queries: SearchQuery[], { signal }: RequestOptions = {}): Promise<SearchBatch> =>
      this.#request("POST", "/geocoding/v1/search/batch", {}, signal, {
        queries: queries.map((query) => Object.fromEntries(Object.entries(query).map(([name, value]) => [name, format(value)]))),
      }),

    /** Suggest addresses and places as someone types. */
    autocomplete: (q: string, { signal, ...options }: SearchOptions = {}): Promise<Places> =>
      this.#request("GET", "/geocoding/v1/autocomplete", { q, ...options }, signal),

    /** Find the address nearest a coordinate, or the area around it. */
    reverse: ({ lat, lon, signal, ...options }: Point & ReverseOptions): Promise<Places> =>
      this.#request("GET", "/geocoding/v1/reverse", { lat, lon, ...options }, signal),
  };

  readonly places = {
    /** List places around a coordinate, optionally by category. */
    nearby: ({ lat, lon, signal, ...options }: Point & NearbyOptions): Promise<Places> =>
      this.#request("GET", "/places/v1/nearby", { lat, lon, ...options }, signal),

    /** Look up one place by its Mapricot ID. */
    get: (id: string, { signal, ...options }: PlaceOptions = {}): Promise<PlaceResult> => {
      if (typeof id !== "string" || id === "") {
        return Promise.reject(new TypeError("places.get needs a place ID; an estimated address has none, so search again to find it"));
      }
      return this.#request("GET", `/places/v1/${encodeURIComponent(id)}`, options, signal);
    },
  };

  readonly routing = {
    /** Find a route through 2 to 20 waypoints. */
    route: (
      waypoints: Point[],
      { signal, ...options }: RouteOptions = {},
    ): Promise<Routes> => this.#request("POST", "/routing/v1/route", {}, signal, { waypoints, ...options }),

    /** Find a fast route through 2 to 20 waypoints, keeping the first and last in place and reordering the rest. */
    optimize: (
      waypoints: Point[],
      { signal, ...options }: RouteOptions = {},
    ): Promise<Routes> => this.#request("POST", "/routing/v1/optimize", {}, signal, { waypoints, ...options }),

    /** The areas reachable from a location within 1 to 4 times, each 1 to 60 minutes. */
    isochrone: ({ signal, ...body }: IsochroneQuery): Promise<Isochrones> =>
      this.#request("POST", "/routing/v1/isochrone", {}, signal, body),
  };

  readonly ipGeolocation = {
    /** Approximate location of a public IP address. */
    lookup: (ip: string, { signal }: RequestOptions = {}): Promise<IpLocation> =>
      this.#request("GET", `/ip-geolocation/v1/${encodeURIComponent(ip)}`, {}, signal),
  };

  /** The key's account. Not billed, so it checks a key for free. */
  account({ signal }: RequestOptions = {}): Promise<Account> {
    return this.#request("GET", "/account", {}, signal);
  }

  async #request<T>(method: string, path: string, params: Params, signal?: AbortSignal, body?: object): Promise<T> {
    // Built by hand, since URLSearchParams.set throws "not implemented" in React Native before 0.80.
    const query = Object.entries(params)
      .flatMap(([name, value]) => (value === undefined ? [] : [`${encodeURIComponent(name)}=${encodeURIComponent(format(value))}`]))
      .join("&");
    const url = this.#baseUrl + path + (query ? `?${query}` : "");
    const headers: Record<string, string> = { Authorization: `Bearer ${this.#apiKey}` };
    if (body) headers["Content-Type"] = "application/json";

    for (let attempt = 0; ; attempt++) {
      if (signal?.aborted) throw abortReason(signal);
      // AbortSignal.timeout and AbortSignal.any would do this, but are missing from browsers before 2022 and 2024.
      const controller = new AbortController();
      const cancel = () => controller.abort(abortReason(signal!));
      const timer = setTimeout(() => controller.abort(namedError("The request timed out.", "TimeoutError")), this.#timeout);
      signal?.addEventListener("abort", cancel);
      let error: MapricotError;
      try {
        const response = await fetch(url, { method, headers, body: body && JSON.stringify(body), signal: controller.signal });
        if (response.ok) return (await response.json()) as T;
        error = await errorFrom(response);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", cancel);
      }

      if (attempt < this.#maxRetries && retryable(error)) {
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
        continue;
      }
      throw error;
    }
  }
}

function abortReason(signal: AbortSignal): unknown {
  return signal.reason ?? namedError("The request was cancelled.", "AbortError");
}

// React Native before 0.89 has no DOMException.
function namedError(message: string, name: string): Error {
  if (typeof DOMException === "function") return new DOMException(message, name);
  return Object.assign(new Error(message), { name });
}

function format(value: string | number | string[] | Point): string {
  if (Array.isArray(value)) return value.join(",");
  if (typeof value === "object") return `${value.lat},${value.lon}`;
  return String(value);
}

async function errorFrom(response: Response): Promise<MapricotError> {
  const requestId = response.headers.get("X-Request-Id");
  try {
    const { error } = await response.json();
    return new MapricotError(response.status, error.code, error.message, requestId);
  } catch {
    return new MapricotError(response.status, "unknown", `HTTP ${response.status}`, requestId);
  }
}

function retryable(error: MapricotError): boolean {
  return error.status === 503 || error.code === "concurrency_exceeded";
}
