# Regional Deployment Architecture

- Status: accepted
- Deciders: Konrad, Stamati, Jordan
- Date: 2025-11-04

## Context and Problem Statement

Enlaye has users across multiple regions (EU, US, Canada). EU users are subject to data residency regulations requiring that their data is never decrypted outside EU infrastructure. How should the application stack be structured to guarantee regional data isolation, while leaving room for cross-region collaboration in the future?

## Decision Drivers

- Data for a given region must never be decrypted on infrastructure outside that region — this includes at-rest storage, but also any server that performs server-side rendering, request routing, or middleware inspection
- Implementation and operational simplicity
- Cross-region collaboration is a known future use case but must not compromise the isolation guarantee

## Considered Options

- **Option A**: Single shared deployment with region-aware routing (e.g. one Vercel project routing to regional backends based on org metadata)
- **Option B**: Edge computing / globally distributed SSR (e.g. Vercel Edge, Cloudflare Workers) with regional data backends
- **Option C**: Fully isolated per-region stacks — separate frontend, backend, database, and storage per region

## Decision Outcome

Chosen option: **Option C — fully isolated per-region stacks**, because it is the only option that satisfies the data residency constraint end-to-end. Options A and B both require a layer that decrypts EU data outside EU infrastructure, which is a hard blocker.

### Positive Consequences

- Regional data residency is guaranteed at every layer — data is not decrypted at any stage on infrastructure in another region
- Each region can be deployed, scaled, and maintained independently
- Clean audit boundary per region for GDPR and equivalent regulations
- Cross-region collaboration can be introduced later without touching the core architecture

### Negative Consequences

- Schema migrations must be applied to each regional database
- Multiple deployments to manage (frontend, backend, infra) per region
  - Partly mitigated by IaC and CD
- Cross-region use cases require explicit integration work

## Pros and Cons of the Options

### Option A: Single shared deployment with region-aware routing

A single Next.js app (e.g. one Vercel project) handles all users and routes backend calls to the appropriate regional API based on org metadata.

- Good, because a single codebase and CI/CD pipeline is simpler to maintain
- Good, because no risk of regional code drift
- Bad, because SSR renders EU user data on whatever server Vercel assigns — which may not be in the EU
- Bad, because any global middleware or routing layer that inspects requests also touches EU data
- Bad, because data residency compliance cannot be guaranteed

### Option B: Edge computing with regional backends

SSR and routing handled at the edge (e.g. Vercel Edge Runtime, Cloudflare Workers), with data stored in regional backends.

- Good, because latency is minimised globally
- Good, because no single origin server
- Bad, because edge nodes are globally distributed by design — EU requests may be processed on non-EU edge nodes
- Bad, because edge runtimes have limited control over where computation happens, making residency guarantees hard to enforce or audit
- Bad, because the same problem as Option A applies: data is decrypted at the edge, outside EU jurisdiction

### Option C: Fully isolated per-region stacks

Each region (EU, US, Canada, …) runs its own independent deployment: a Next.js frontend, an enlaye-ai backend, a PostgreSQL database, and S3 document storage. An organisation is assigned to a region at creation time and all its data lives exclusively in that region.

- Good, because an organisation's data never leaves that region's infrastructure at any layer
- Good, because each region is independently operable and auditable
- Good, because the architecture scales naturally to new regions
- Bad, because operational surface is multiplied per region (deployments, migrations, monitoring)
  - Partly mitigated by IaC and CD
- Bad, because cross-region collaboration requires explicit integration work

## Architecture

```mermaid
flowchart RL
    subgraph US
        USW[webapp]
        USB[backend]
        USD[database & S3]
        USW <--> USB
        USW --> USD
        USB --> USD
    end

    subgraph EU
        EUW[webapp]
        EUB[backend]
        EUD[database & S3]
        EUW <--> EUB
        EUW --> EUD
        EUB --> EUD
    end

    USW <-.-> EUW
```

_Dashed elements represent the potential cross-region integration layer (see below). Solid arrows are the core per-region stack._

## Cross-Region Collaboration

The scenario of parties in different regions collaborating on a shared project is a real use case, but is treated as an explicit **Enlaye-to-Enlaye integration**, not a built-in architectural feature.

Each regional instance remains sovereign. Projects can be explicitly configured to share specific data with a project in another Enlaye instance, similar to how two independent platforms would integrate. Data access policies are user-configured per project. Data only crosses region boundaries as a result of an explicit, visible integration — never implicitly.

## Open Questions

- **Authentication**: Clerk is a global service. Whether org and user metadata held in Clerk falls under data residency requirements needs legal review. If it does, a regional auth solution would be needed.
- **Analytics**: Whether behavioral analytics (PostHog) must be region-isolated also requires legal review.
