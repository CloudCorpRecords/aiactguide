/**
 * aiactguide core: a forwarding client for the hosted
 * MCP server at https://mcp.euaiactlaw.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://mcp.euaiactlaw.com/mcp
 * and may be replaced with the AIACTGUIDE_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `aiactguide error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://mcp.euaiactlaw.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/euaiactlaw-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "description": "Get the full amended text of one article of the EU AI Act, including lettered numbers such as \"60a\".",
    "inputSchema": {
      "type": "object",
      "properties": {
        "number": {
          "type": "string",
          "description": "Article number, e.g. \"6\", \"25\", \"60a\""
        }
      },
      "required": [
        "number"
      ]
    },
    "name": "get_article"
  },
  {
    "description": "Get the full text of one recital of the EU AI Act.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "number": {
          "type": "integer",
          "description": "Recital number"
        }
      },
      "required": [
        "number"
      ]
    },
    "name": "get_recital"
  },
  {
    "description": "Get the full text of one annex of the EU AI Act (roman numeral).",
    "inputSchema": {
      "type": "object",
      "properties": {
        "number": {
          "type": "string",
          "description": "Annex number as roman numeral, e.g. \"III\", \"XIV\""
        }
      },
      "required": [
        "number"
      ]
    },
    "name": "get_annex"
  },
  {
    "description": "Get the Article 3 definition of a term used in the EU AI Act.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "term": {
          "type": "string",
          "description": "The defined term, e.g. \"provider\", \"high-risk AI system\""
        }
      },
      "required": [
        "term"
      ]
    },
    "name": "get_definition"
  },
  {
    "description": "Full-text search over articles, recitals and annexes of the EU AI Act. Returns ranked matches with snippets.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string"
        },
        "scope": {
          "type": "string",
          "enum": [
            "articles",
            "recitals",
            "annexes",
            "all"
          ],
          "description": "Defaults to all"
        },
        "limit": {
          "type": "integer",
          "description": "Max results to return (default 5, hard cap 25)"
        }
      },
      "required": [
        "query"
      ]
    },
    "name": "search_text"
  },
  {
    "description": "List the obligations for a role under the EU AI Act, optionally filtered by risk tier.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "role": {
          "type": "string",
          "enum": [
            "provider",
            "deployer",
            "importer",
            "distributor",
            "notified_body",
            "authority"
          ]
        },
        "risk_tier": {
          "type": "string",
          "enum": [
            "unacceptable",
            "prohibited",
            "high",
            "high-risk",
            "high_risk",
            "transparency",
            "limited",
            "minimal",
            "all"
          ],
          "description": "Filter by risk tier; \"all\" = no filter. Synonyms accepted."
        },
        "limit": {
          "type": "integer",
          "description": "Max obligations to return (default all, hard cap 25 per call)"
        },
        "offset": {
          "type": "integer",
          "description": "Skip this many obligations (for paging)"
        },
        "fields": {
          "type": "string",
          "enum": [
            "full",
            "compact"
          ],
          "description": "compact omits provision_text"
        }
      },
      "required": [
        "role"
      ]
    },
    "name": "get_obligations"
  },
  {
    "description": "Show which EU AI Act obligations and phases are in force or pending as of a given date.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "date": {
          "type": "string",
          "description": "ISO date, e.g. \"2027-06-01\". Defaults to today."
        }
      }
    },
    "name": "get_deadlines"
  },
  {
    "description": "Run the EU AI Act compliance assessment: given the entity's answers (same decision tree as the interactive checker on euaiactlaw.com), returns the applicable roles, risk classification, full obligation list with legal basis and deadlines, and notes (e.g. Annex I Section B reduced regime, open-source GPAI exception, Art 27(3) NCA notification, distributor obligations under Art 24). Pass answers keyed by step id (E1, E2, S1, R1-R5, HR1-HR6, ...); E1 (roles) is required. Multi-select steps take arrays of option ids; single-choice steps take one option id.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "E1": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "provider",
              "deployer",
              "distributor",
              "importer",
              "product_manufacturer",
              "auth_rep"
            ]
          },
          "description": "What is your role in relation to the AI system? Options: provider = Provider; deployer = Deployer; distributor = Distributor; importer = Importer; product_manufacturer = Product Manufacturer; auth_rep = Authorised Representative. Omit keys that do not apply to your scenario."
        },
        "E2": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "rename",
              "repurpose",
              "substantial_mod",
              "none"
            ]
          },
          "description": "Do you or any downstream entity make any of these modifications? Options: rename = Putting a different name or trademark on the system; repurpose = Modifying the intended purpose of a system already in operation; substantial_mod = Performing a substantial modification (Article 3(23)) to the system; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "E3": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "ai_with_product",
              "ai_after_product",
              "none"
            ]
          },
          "description": "Does your product integrate an AI system and meet either criterion? Options: ai_with_product = AI system placed on the market together with the product under manufacturer name/trademark; ai_after_product = AI system put into service under manufacturer name/trademark after product placed on market; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "HR1": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "aviation_security",
              "motor_type_approval",
              "machinery",
              "vehicles_two_three",
              "agri_vehicles",
              "marine",
              "rail",
              "motor_vehicles",
              "civil_aviation",
              "none"
            ]
          },
          "description": "Does your AI system fall within any Annex I, Section B categories? Options: aviation_security = Civil aviation security; motor_type_approval = Motor vehicles type approval; machinery = Machinery; vehicles_two_three = Two/three-wheel vehicles and quadricycles; agri_vehicles = Agricultural and forestry vehicles; marine = Marine equipment; rail = Interoperability of rail systems; motor_vehicles = Motor vehicles and their trailers; civil_aviation = Civil aviation; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "HR2": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "toys",
              "recreational",
              "lifts",
              "atex",
              "radio",
              "pressure",
              "cableway",
              "ppe",
              "gas",
              "medical",
              "ivd",
              "none"
            ]
          },
          "description": "Does your AI system fall within any Annex I, Section A categories? Options: toys = Toys; recreational = Recreational craft & personal watercraft; lifts = Lifts and safety components of lifts; atex = Equipment for potentially explosive atmospheres; radio = Radio equipment; pressure = Pressure equipment; cableway = Cableway installations; ppe = Personal protective equipment; gas = Appliances burning gaseous fuels; medical = Medical devices; ivd = In vitro diagnostic medical devices; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "HR3": {
          "type": "string",
          "enum": [
            "yes",
            "no"
          ],
          "description": "Is your product required to undergo third-party conformity assessment under the applicable EU laws? Options: yes = Yes — third-party conformity assessment is required; no = No — manufacturer self-declaration or no third-party assessment required. Omit keys that do not apply to your scenario."
        },
        "HR4": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "biometrics",
              "critical_infra",
              "education",
              "employment",
              "essential_services",
              "law_enforcement",
              "migration",
              "justice",
              "none"
            ]
          },
          "description": "Does your AI system fall within any Annex III high-risk categories? Options: biometrics = Biometrics; critical_infra = Critical infrastructure; education = Educational and vocational training; employment = Employment, workers management, self-employment access; essential_services = Access to essential private/public services and benefits; law_enforcement = Law enforcement; migration = Migration, asylum, border control; justice = Administration of justice and democratic processes; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "HR5": {
          "type": "string",
          "enum": [
            "yes",
            "no"
          ],
          "description": "Does your AI system pose a significant risk of harm to health, safety, or fundamental rights? Options: yes = Yes — poses significant risk (or system performs profiling of natural persons); no = No — meets one of the Art 6(3) derogation conditions. Omit keys that do not apply to your scenario."
        },
        "HR6": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "toys",
              "recreational",
              "lifts",
              "atex",
              "radio",
              "pressure",
              "cableway",
              "ppe",
              "gas",
              "medical",
              "ivd",
              "none"
            ]
          },
          "description": "Does your product include an AI system as a \"safety component\" AND fall within Annex I, Section A categories? Options: toys = Toys; recreational = Recreational craft & personal watercraft; lifts = Lifts and safety components of lifts; atex = Equipment for potentially explosive atmospheres; radio = Radio equipment; pressure = Pressure equipment; cableway = Cableway installations; ppe = Personal protective equipment; gas = Appliances burning gaseous fuels; medical = Medical devices; ivd = In vitro diagnostic medical devices; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "S1": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "placing_eu",
              "gpai_eu",
              "established_eu",
              "importer_eu",
              "distributor_eu",
              "output_eu",
              "none"
            ]
          },
          "description": "Do you meet any of the following criteria for EU AI Act applicability? Options: placing_eu = I am placing on the market or putting into service AI systems in the EU; gpai_eu = I am placing on the market General Purpose AI (GPAI) models in the EU; established_eu = I am established or located within the EU; importer_eu = I am an importer placing on the EU market a system bearing a non-EU entity name; distributor_eu = I am a distributor making an AI system available on the EU market; output_eu = My AI system's output is used in the EU; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "R1": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "high_flops",
              "commission_decision",
              "none"
            ]
          },
          "description": "Does your AI model meet any systemic risk criteria? (GPAI only) Options: high_flops = High impact capabilities (trained with cumulative compute >10²⁵ FLOPs); commission_decision = Commission has decided the model has high capabilities or impact (Annex XIII criteria); none = None of the above (or this is not a GPAI model). Omit keys that do not apply to your scenario."
        },
        "R2": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "military",
              "third_country_law",
              "research",
              "open_source",
              "personal_use",
              "none"
            ]
          },
          "description": "Does your system or use-case fall within any exclusion category? Options: military = AI systems developed and used exclusively for military purposes; third_country_law = Public authorities / international organisations in third countries using AI for law enforcement or judicial cooperation; research = AI research and development activity (not yet placed on market); open_source = AI components provided under free and open-source licences; personal_use = Purely personal, non-professional activity by a natural person; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "R3": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "subliminal",
              "vulnerable_exploit",
              "biometric_categorisation_prohibited",
              "social_scoring",
              "predictive_policing",
              "facial_scraping",
              "emotion_recognition_prohibited",
              "realtime_rbi",
              "nonconsensual_intimate",
              "none"
            ]
          },
          "description": "Does your system perform any prohibited AI practices? Options: subliminal = Subliminal techniques, manipulation, or deception; vulnerable_exploit = Exploiting vulnerabilities of specific groups; biometric_categorisation_prohibited = Biometric categorisation to infer sensitive attributes; social_scoring = Social scoring — evaluating or classifying persons based on social behaviour; predictive_policing = Predictive policing based solely on profiling or personality traits; facial_scraping = Untargeted scraping of facial images from internet/CCTV to expand databases; emotion_recognition_prohibited = Emotion recognition in workplace or educational institutions; realtime_rbi = Real-time remote biometric identification in publicly accessible spaces for law enforcement; nonconsensual_intimate = Generating or manipulating non-consensual intimate material or child sexual abuse material; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "R4": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "deepfake",
              "public_interest_text",
              "emotion_biometric",
              "natural_persons",
              "synthetic_content",
              "none"
            ]
          },
          "description": "Does your system perform any transparency-triggering functions? Options: deepfake = Generating or manipulating image/audio/video constituting a deep fake; public_interest_text = Generating or manipulating text published for matters of public interest (e.g., news); emotion_biometric = Emotion recognition or biometric categorisation (non-prohibited); natural_persons = Interacting directly with natural persons (e.g., chatbot); synthetic_content = Generating synthetic audio, image, video, or text content; none = None of the above. Omit keys that do not apply to your scenario."
        },
        "R5": {
          "type": "string",
          "enum": [
            "yes",
            "no"
          ],
          "description": "Are you a body governed by public law, or a private entity providing public services, or operating in insurance/banking? Options: yes = Yes — public law body, public service provider, or insurance/banking entity; no = No — private entity not providing public services and not in insurance/banking. Omit keys that do not apply to your scenario."
        }
      },
      "required": [
        "E1"
      ]
    },
    "name": "assess_compliance"
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `aiactguide error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class AiactguideClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).AIACTGUIDE_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "aiactguide", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): AiactguideClient {
  return new AiactguideClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new AiactguideClient(deps).callTool(name, args);
}
