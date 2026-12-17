# BlendCAD: phased plan (draft)

Idea: a parts-and-code-driven generator that makes code-aware, part-by-part models (Blender + glTF), with real stock materials, and outputs the model, the parts table, the cut list and the checks together.

What we already have (the seed): `cad/lib.py` (primitives, booleans, textures), `cad/mats.py` (materials), `yurt_build.py` / `site_build.py` (assemblies with part codes), and a model check that compares modeled piece counts to the parts table.

## Phase 0: library hardening (what exists, cleaned up)
- Split `lib.py` into: geometry kernel, materials, exporter, checker.
- Parts have typed fields: code, material, nominal and actual size, count. The BOM and cut list are generated from the model, never typed by hand.

## Phase 1: stock catalog (data, not code)
- `catalog/lumber.json` (2x4 .. 2x12, LVL, 4x4, 4x6; nominal vs actual), `sheet.json` (OSB, ply, drywall), `fasteners.json`, `pipe.json` (PEX, PVC, copper), `electrical.json` (boxes, devices, wire gauges).
- Each item: dimensions, unit, supplier SKU slot, price slot, notes.

## Phase 2: assembly primitives with rules
- Wall (studs on 16 in centers, plates, headers, openings), floor (joists, subfloor), roof (rafters or trusses), slab.
- Rules in data: stud spacing, header sizes by span, fastener schedule. Rules cite the code section they came from.

## Phase 3: code layer (the hard and valuable part)
- Start with one code at a time: Michigan Residential Code (IRC-based) for framing, then NEC for electrical.
- Encode as checkable rules (e.g. "outlet every 12 ft of wall, none further than 6 ft from an opening", "GFCI within 6 ft of a sink"). Output a pass/fail report with the section reference.
- Never claim compliance. It's a checker and a draft; the stamped plans of a licensed engineer win (same stance as the yurt book).

## Phase 4: systems routing
- Electrical (panel, circuits, boxes, devices, wire runs), plumbing (supply, DWV slopes, fixtures), HVAC/radiant loops. Each routed run is a part list.

## Phase 5: finish assemblies
- Bathroom: shower pan, curb, waterproofing, tile layout with cut pieces, tub surround, vanity and counter. Floors: layout with waste factor. Cabinets and counters from a parametric box system.

## Phase 6: local model assist
- Don't train first. Step one: a local LLM that writes the build scripts against the catalog and rules (RAG over code excerpts via Indra), validated by the checker. Fine-tune later only if the retrieval approach plateaus, using accepted script/checker pairs as the data.

## Phase 7: beyond houses
- Same kernel for the swing, furniture, rigs, stands. Only the catalog and rule packs change.

## Guardrails
- Each phase ends with one real thing built and checked (yurt = phase 0 to 2, bathroom = phase 5).
- Don't start phase N+1 until phase N produces a clean model check.
