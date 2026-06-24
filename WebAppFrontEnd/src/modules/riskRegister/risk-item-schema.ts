import { rbsCategory, type RbsCategory } from "@/db/schema";
import z from "zod";

export {
  ITEM_TYPES,
  PHASES,
  STATUSES,
  RESPONSIBLE_PARTIES,
  RISK_RESPONSE_STRATEGIES,
  OPPORTUNITY_RESPONSE_STRATEGIES,
  RBS_SUBTYPES,
  riskItemSchema,
};
export type {
  ItemType,
  Phase,
  Status,
  ResponsibleParty,
  ResponseStrategy,
  RiskItem,
};

// ─── Enums ────────────────────────────────────────────────────────────────────

const ITEM_TYPES = ["Ri", "Op"] as const;
type ItemType = (typeof ITEM_TYPES)[number];

const PHASES = [
  "DESIGN",
  "PRE_CONSTRUCTION",
  "CONSTRUCTION",
  "CLOSEOUT",
] as const;
type Phase = (typeof PHASES)[number];

const STATUSES = [
  "OPEN",
  "NEGOTIATION",
  "REVIEW",
  "IN_PROGRESS",
  "PAUSED",
  "COMPLETED",
] as const;
type Status = (typeof STATUSES)[number];

const RESPONSIBLE_PARTIES = ["INTERNAL", "EXTERNAL", "SUBCONTRACTOR"] as const;
type ResponsibleParty = (typeof RESPONSIBLE_PARTIES)[number];

const RISK_RESPONSE_STRATEGIES = [
  "AVOID",
  "MITIGATE",
  "TRANSFER",
  "ACCEPT",
] as const;

const OPPORTUNITY_RESPONSE_STRATEGIES = [
  "EXPLOIT",
  "ENHANCE",
  "SHARE",
  "ACCEPT",
] as const;

type ResponseStrategy =
  | (typeof RISK_RESPONSE_STRATEGIES)[number]
  | (typeof OPPORTUNITY_RESPONSE_STRATEGIES)[number];

// ─── RBS Subtypes ─────────────────────────────────────────────────────────────
// Keyed by the rbsCategory enum value (see @/db/schema). The UI filters this map
// by the selected category to populate the subtype dropdown.

const RBS_SUBTYPES: Record<RbsCategory, readonly string[]> = {
  project_governance_definition: [
    "Business case",
    "Scope",
    "Delivery method",
    "Project organization",
    "Owner-furnished items",
    "Charter and decision rights",
  ],
  bid_strategy_tender_process: [
    "Go/no-go decisions",
    "Pursuit cost",
    "Win probability",
    "Competitive positioning",
    "Bid bonds",
    "Qualifications",
    "Alternates",
    "BAFO rounds",
    "Pre-construction services scope and pricing",
    "Market intelligence at bid",
    "Bid clarifications process",
  ],
  estimating_pricing_contingency: [
    "Base unit rates",
    "Takeoff completeness",
    "Escalation and inflation assumptions",
    "Markup structure",
    "Bid contingency adequacy",
    "AACE estimate class gates",
    "Range estimating",
    "Monte Carlo",
    "Risk-funded contingency build",
    "Provisions methodology",
  ],
  commercial_contractual: [
    "Contract clauses (indemnity, LDs, NDFD, DSC, warranty, dispute resolution)",
    "Award negotiation",
    "Contract changes and directives",
  ],
  design_technical: [
    "Design completeness at NTP",
    "Errors & omissions",
    "BIM coordination",
    "Codes and standards",
    "Performance specifications",
    "Constructibility review",
    "Value engineering",
    "Design interfaces",
  ],
  site_geotechnical: [
    "Pre-bid investigation adequacy",
    "Subsurface conditions",
    "Contamination",
    "Undocumented utilities",
    "Archaeology",
    "ROW and easements",
    "Seismic",
    "UXO",
    "Demolition hazmat",
  ],
  permitting_regulatory: [
    "Building permits",
    "NEPA/CEQA",
    "NPDES",
    "Zoning",
    "AHJ interpretations",
    "Inspections",
    "TCO/CO",
    "Tariffs and trade restrictions",
    "Environmental compliance",
  ],
  procurement_supply_chain: [
    "Commodity volatility",
    "Equipment lead-times",
    "Supplier failure or bankruptcy",
    "MWBE participation",
    "Freight and logistics",
    "Subcontractor pre-qualification and default",
    "Buyout",
  ],
  partners_joint_venture: [
    "JV/consortium formation",
    "Partner due diligence",
    "Profit-share negotiation",
    "Multi-party scope splits",
    "JV governance (deadlock, decision authority)",
    "Partner default",
    "Joint-and-several liability",
    "Back-to-back contracts",
  ],
  construction_execution_methods: [
    "Productivity",
    "Crane and heavy-lift planning",
    "Erection sequencing",
    "Falsework and shoring",
    "Excavation",
    "Hot work",
    "Work at heights",
    "LOTO",
    "Test and balance",
    "Commissioning",
    "Punchlist",
  ],
  resources: [
    "Craft labor shortages",
    "Jurisdictional disputes",
    "Strikes",
    "Equipment availability and breakdown",
    "Hoisting bottlenecks",
    "Housing for remote projects",
    "Per diem and travel",
  ],
  schedule_logistics: [
    "Schedule compression",
    "Critical path concentration",
    "Float erosion",
    "Baseline acceptance",
    "Concurrent delay",
    "Acceleration",
    "Time impact analysis",
    "Bid schedule realism",
  ],
  cost_financial: [
    "General conditions",
    "Insurance premiums",
    "Sub pricing post-award",
    "FX exposure",
    "Financing cost",
    "Owner payment delays",
    "Funding shortfalls",
    "Bonding capacity",
    "Tax exposure",
  ],
  health_safety_security: [
    "Recordable injuries",
    "Fatality",
    "Theft and vandalism",
    "Threats and workplace violence",
    "Pandemic disruption",
    "Heat and cold stress",
    "Public safety",
    "Traffic control",
  ],
  quality_performance: [
    "Rework",
    "Non-conformance reports",
    "Performance specifications not met",
    "Latent defects",
    "Commissioning failures",
    "Building envelope failures",
    "Mock-up failures",
  ],
  external_events_force_majeure: [
    "Weather",
    "Climate",
    "Natural disasters (flood, fire, seismic)",
    "War and terrorism",
    "Civil unrest",
    "Pandemic",
    "Trade sanctions",
    "Sovereign risk",
    "Critical infrastructure outage",
  ],
  stakeholder_political: [
    "Owner alignment and decision capacity",
    "Owner readiness for NTP",
    "Community and neighbor relations",
    "Lender and equity intervention",
    "Insurer behavior",
    "Political turnover",
    "Tribal consultation",
    "Geopolitical for international projects",
  ],
  it_cyber: [
    "Ransomware on project systems",
    "BIM model corruption or unauthorized changes",
    "Phishing leading to wire fraud",
    "OT/SCADA security at commissioning",
    "Personal data breach",
    "GPS spoofing on machine control",
  ],
  esg_sustainability: [
    "Embodied carbon limits",
    "LEED/WELL/LBC certification",
    "Waste diversion targets",
    "Modern slavery in supply chain",
    "Local hire commitments",
    "Greenwashing exposure",
  ],
  closeout_warranty: [
    "Lien claims",
    "Substantial completion disputes",
    "Retention release delays",
    "Warranty service obligations during DLP",
    "Lessons-learned capture",
  ],
};

// ─── Schema ───────────────────────────────────────────────────────────────────
// Computed fields (not stored) — implemented in ./computedFields.ts (keep in sync):
//   inherentProbBand    = min(floor(inherentProbability / 20) + 1, 5)
//   inherentRiskScore   = inherentSeverity × inherentProbBand
//   predictedCost       = round(inherentCost × inherentProbability / 100)
//   residualProbBand    = min(floor(residualProbability / 20) + 1, 5)
//   residualRiskScore   = residualSeverity × residualProbBand
//   residualCost        = round(inherentCost × residualProbability / 100)

const riskItemSchema = z
  .object({
    // ── Primary Details ──────────────────────────────────────────────────────
    title: z.string().min(1),
    type: z.enum(ITEM_TYPES),

    // ── Details ──────────────────────────────────────────────────────────────
    description: z.string().optional(),
    discipline: z.string().optional(),
    rbsCategory: z.enum(rbsCategory.enumValues).optional(),
    rbsSubtype: z.string().optional(),
    tags: z.array(z.string()).optional(),
    phase: z.enum(PHASES).optional(),
    assignedTo: z.array(z.string()).optional(),
    status: z.enum(STATUSES).optional(),
    dateIdentified: z.date().optional(),
    lastReviewed: z.date().optional(),
    cause: z.string().optional(),
    event: z.string().optional(),
    affect: z.string().optional(),
    earlyWarning: z.string().optional(),

    // ── Allocation Details ───────────────────────────────────────────────────
    reviewer: z.array(z.string()).optional(),
    approver: z.array(z.string()).optional(),
    responsibleParty: z.enum(RESPONSIBLE_PARTIES).optional(),
    allocationPercentage: z.number().min(0).max(100).optional(),

    // ── Score Details ────────────────────────────────────────────────────────
    // inherentProbability is also used in Cost Details for predictedCost.
    inherentProbability: z.number().min(0).max(100).optional(),
    inherentSeverity: z.number().int().min(1).max(5).optional(),

    // ── Cost Details ─────────────────────────────────────────────────────────
    // residualProbability is also used in Treatment Details for residualRiskScore.
    currency: z.enum(["USD", "EUR", "CAD"]).optional(),
    inherentCost: z.number().int().optional(),
    residualProbability: z.number().min(0).max(100).optional(),
    allocatedContingency: z.number().int().optional(),

    // ── Treatment Details ────────────────────────────────────────────────────
    mitigationSuggestions: z.string().optional(),
    responseStrategy: z
      .enum([
        ...RISK_RESPONSE_STRATEGIES,
        ...OPPORTUNITY_RESPONSE_STRATEGIES,
      ] as const)
      .optional(),
    residualSeverity: z.number().int().min(0).max(5).optional(),

    // ── Schedule Details ─────────────────────────────────────────────────────
    linkedActivityId: z.string().optional(),
    timeImpact: z.string().optional(),
    criticalPath: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.responseStrategy) return;
    const valid: readonly ResponseStrategy[] =
      data.type === "Ri"
        ? RISK_RESPONSE_STRATEGIES
        : OPPORTUNITY_RESPONSE_STRATEGIES;
    if (!valid.includes(data.responseStrategy)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid response strategy for ${data.type === "Ri" ? "Risk" : "Opportunity"}`,
        path: ["responseStrategy"],
      });
    }
  });

type RiskItem = z.infer<typeof riskItemSchema>;
