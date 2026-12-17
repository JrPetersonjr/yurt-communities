// Single source of truth for the yurt: key numbers, parts, supplies, site items.
// Sizes in inches unless stated. DRAFT for planning: the licensed Michigan engineer's
// stamped plans override every number here (deck: "every plan is reviewed and stamped").

export const REV = "Rev A (draft), 2026-12-17";

export const SPEC = [
  ["Shape", "12-sided, one flat face on the door side"],
  ["Floor diameter", "20 ft across the corners (about 314 sq ft inside)"],
  ["Wall", "2x6 framed panels, 97-1/8 in tall (12 panels, each 62 in wide)"],
  ["Roof", "6:12 cone, 24 rafters to a compression ring, 36 in clear dome skylight"],
  ["Peak height", "About 12-1/2 ft to the top of the dome"],
  ["Openings", "1 insulated door (36 x 80), 2 windows (28 x 36), 1 skylight"],
  ["Floor", "Radiant slab, 24 ft round, 4 in concrete over 2 in foam and 6 in gravel"],
  ["Heat", "Hot water in the slab from the site boiler, plus a wood stove in every yurt"],
  ["Envelope", "Mineral wool in walls (R-23) and roof (R-30), cream vinyl-coated fabric outside, pine inside"],
  ["Loads and frost depth", "Snow, wind and frost depth come from the county building office and the engineer's plans. Not set here."]
];

// code, name, qty per yurt, spec, group (for the 3D model colors and steps)
export const PARTS = [
  ["GR", "Gravel base", "1", "6 in compacted 3/4 in crushed stone, 26 ft round", "site"],
  ["XP", "Foam under slab", "1", "2 in XPS, 24 ft round (cut from 4x8 sheets)", "site"],
  ["SL", "Radiant slab", "1", "24 ft round, 4 in, 4000 psi fiber concrete, wire mesh. Edge and footing per engineer", "site"],
  ["PX", "Hot water loop", "1", "1/2 in PEX-AL-PEX, one loop at 12 in spacing, about 500 ft, tied to the mesh", "site"],
  ["SP", "Sill plate", "13", "2x6 pressure treated, 15 degree mitered ends. 12 faces; the door face is cut in two", "wood"],
  ["GK", "Sill gasket", "13", "1/4 in closed-cell foam, 5-1/2 in wide, under every sill plate", "wood"],
  ["AN", "Sill anchor", "24", "1/2 x 6 in wedge anchor with washer and nut, 2 per face", "steel"],
  ["MF", "Valve box", "1", "Supply and return ball valves in a buried box beyond the slab edge", "steel"],
  ["WS", "Wall stud", "57", "2x6 x 92-5/8 in. 24 of them are end studs ripped to 15 degrees where the panels meet", "wood"],
  ["JK", "Jack stud", "6", "2x6. Door: 83-1/8 in (2). Windows: 71 in (4)", "wood"],
  ["CP", "Window cripple", "4", "2x6, cut to fit above and below each window", "wood"],
  ["HD", "Header", "3", "Door: LVL 3-1/2 x 9-1/2 x 41. Windows (2): doubled 2x6 on edge, 32 in", "wood"],
  ["WL", "Window sill", "2", "2x6 x 32 in, laid flat, 36 in above the slab", "wood"],
  ["TP", "Top plate", "24", "2x6, mitered, 2 layers (12 per layer)", "wood"],
  ["TT", "Corner tie", "12", "1/8 in galvanized strap, two 6 x 12 in legs, one on each face at every corner", "steel"],
  ["WH", "Wall sheathing", "16", "7/16 in OSB sheets, cut into 12 panels with the door and window openings", "wood"],
  ["TR", "Eave tension ring", "1", "1/4 in galvanized 7x19 cable, about 66 ft, 2 turnbuckles, 8 clamps", "steel"],
  ["RF", "Rafter", "24", "2x8 x 12 ft, cut to about 119 in with a bird's mouth", "wood"],
  ["RT", "Rafter tie", "48", "Galvanized rafter-to-plate connector, one each end", "steel"],
  ["CR", "Compression ring", "1", "48 in OD x 36 in ID x 4-1/2 in, 3 layers of 2x6 flat, glued and screwed", "wood"],
  ["SK", "Skylight dome", "1", "36 in clear acrylic dome on an insulated curb, with flashing", "glass"],
  ["RD", "Roof deck", "16", "5/8 in exterior plywood sheets, cut into 24 pie-shaped gores. A hole for the flue", "wood"],
  ["DR", "Door", "1", "36 x 80 insulated exterior door, frame, threshold", "wood"],
  ["WN", "Window", "2", "28 x 36 insulated casement, on the side faces", "glass"],
  ["IN", "Wall and roof insulation", "900 sq ft", "Mineral wool: R-23 in the 2x6 walls, R-30 in the roof bays", "insul"],
  ["WB", "Wall wrap and roof membrane", "1", "Housewrap on walls (500 sq ft), ice-and-water membrane on roof deck (2 rolls)", "membrane"],
  ["FB", "Fabric cover", "1 set", "Cream 18 oz vinyl-coated polyester, heat-welded: 12 wall panels, 24 roof gores, about 1,000 sq ft", "fabric"],
  ["TM", "Trim", "140 ft", "Cedar 1x6: base band and eave fascia", "trim"],
  ["TG", "Interior finish", "950 sq ft", "1x6 tongue-and-groove pine, walls and ceiling", "trim"],
  ["ST", "Wood stove", "1", "UL-listed small stove, about 20,000-30,000 BTU, 6 in flue", "stove"],
  ["CH", "Chimney", "1 set", "6 in insulated Class A pipe, about 14 ft, roof support box, flashing, storm collar, cap", "stove"],
  ["HP", "Hearth pad", "1", "40 x 40 in non-combustible pad, to the stove's listing", "stove"],
  ["AL", "Alarms", "2", "Smoke alarm and carbon monoxide alarm", "stove"]
];

// Consumables and sundries per yurt: item, amount, unit, note
export const SUPPLIES = [
  ["Crushed stone, 3/4 in", 9, "cu yd", "Base, with margin"],
  ["Concrete, 4000 psi fiber", 6.5, "cu yd", "4 in slab plus thickened edge"],
  ["Foam sheet, 2 in XPS 4x8", 15, "sheets", "Under slab"],
  ["Poly vapor barrier, 10 mil", 600, "sq ft", "Over the foam"],
  ["Welded wire mesh 6x6", 500, "sq ft", "Holds the PEX"],
  ["Framing nails, 16d", 10, "lb", ""],
  ["Framing nails, 8d", 5, "lb", ""],
  ["Structural screws", 100, "each", "Plates, ring, ties"],
  ["Roofing and sheathing screws", 8, "lb", ""],
  ["Finish nails", 3, "lb", "Pine interior and trim"],
  ["Sealant and flashing tape", 6, "each", "4 tubes, 2 rolls"],
  ["Pipe insulation for supply and return", 60, "ft", "Leads from boiler main"],
  ["Interior sealer", 2, "gal", ""],
  ["Back yard kit", 1, "kit", "2 raised beds (3 x 8 ft), soil, 60 ft low fence, one fruit tree"]
];

// Items per circle (shared center)
export const CIRCLE = [
  ["Fire pit ring", 1, "each", "Stone ring with a safe clearance"],
  ["Seating", 6, "each", "Log or timber benches around the fire"],
  ["Gravel paths", 120, "ft", "4 ft wide, to the neighboring circle or gate"],
  ["Round gathering deck (first circle)", 1, "each", "About 24 ft across, around the fire"],
  ["Path lights", 8, "each", "Low, shielded"]
];

// Items per site (needs sizing by engineer, scales with yurt count)
export const SITE = [
  ["Boiler and loop mains", "One boiler warms every patio. Size and fuel by engineer from total slab load. Insulated supply and return mains to each circle."],
  ["Well", "One well per site, sized for the number of yurts, the bathhouse and RV sites."],
  ["Septic", "Sized by engineer and county health department for yurts, bathhouse and RV sites."],
  ["Electric service", "Site service and sub-panels to RV pedestals, bathhouse, boiler, path lights."],
  ["Bathhouse", "Shared bathhouse for the campground phase: toilets, showers, laundry."],
  ["RV pads", "Gravel pads with pedestal: power, water, sewer."],
  ["Entrance sign and gate", "Cedar posts and sign board."]
];

export const STEPS = [
  { n: 1, title: "Prepare the site and pour the patio", marks: ["GR", "XP", "SL", "PX", "MF"], hi: ["PX", "MF"], showAll: false,
    text: ["Strip the topsoil and dig to the depth and width the engineer gives for the footing and edge.",
      "Place the gravel in lifts, compact each lift, then lay the foam sheets with tight joints.",
      "Roll out the poly, lay the wire mesh, and tie the PEX loop to it at 12 in spacing. Run both ends to the boiler main trench.",
      "Fill the loop with water and pressurize it before the pour, and keep it under pressure while the concrete cures.",
      "Pour and finish the slab. Cut or form the 24 ft circle. Mark the yurt's center on it."],
    check: "The loop holds the test pressure the engineer sets, for the full test time, before and after the pour. The slab is flat within 1/4 in over 10 ft." },
  { n: 2, title: "Set the sill ring", marks: ["SL", "SP", "GK", "AN"], hi: ["SP", "GK", "AN"],
    text: ["Mark the 12-sided outline on the slab from the center: 12 corners, 120 in from center.",
      "Lay the foam gasket, set the 12 sill plates on the lines, and drill for the anchors. Place 2 anchors per plate and tighten.",
      "Mark the door face. Keep the door face on the side you want your front path."],
    check: "Every corner is 120 in from the center, within 1/8 in. The sill ring is level within 1/8 in all around." },
  { n: 3, title: "Frame and raise the wall panels", marks: ["SL", "SP", "GK", "AN", "WS", "JK", "CP", "HD", "WL"], hi: ["WS", "JK", "CP", "HD", "WL"],
    text: ["Build the 12 panels flat on the slab: 5 studs at 16 in spacing, ends against the plates.",
      "Door panel: two king studs, two jacks, LVL header. Window panels: framed to 28 x 36 with a header and cripples.",
      "Raise each panel, plumb it, brace it, and screw it to the sill. Screw the panels to each other at the corners."],
    check: "Each panel is plumb within 1/8 in. The corners line up and the ring still measures 120 in from the center." },
  { n: 4, title: "Top plates and the tension ring", marks: ["SL", "SP", "GK", "AN", "WS", "JK", "CP", "HD", "WL", "TP", "TT", "TR"], hi: ["TP", "TT", "TR"],
    text: ["Put on the first top plate layer, then the second, with joints staggered so they land over different panels.",
      "Run the cable around the outside of the top plate, over a bed of pads at the corners. Fit the two turnbuckles.",
      "Do not finish the tension yet. Take up the slack only."],
    check: "The top plate is level around the whole ring and is 97-1/8 in above the slab." },
  { n: 5, title: "Raise the compression ring and hang the rafters", marks: ["SL", "SP", "GK", "AN", "WS", "JK", "CP", "HD", "WL", "TP", "TT", "TR", "CR", "RF", "RT"], hi: ["CR", "RF", "RT"],
    text: ["Build the center post and stand it at the middle of the slab. Set the compression ring on it, level, at 145 in above the slab.",
      "Hang the first four rafters, one in each direction, and check the ring is still level and centered.",
      "Hang the other 20 rafters. Fasten every rafter to the ring and to the top plate with the ties.",
      "Take up the cable until the engineer's tension is reached. Then remove the center post."],
    check: "Ring is centered within 1/4 in and level within 1/8 in. All rafters touch the ring and sit on the plate. The wall has not moved out." },
  { n: 6, title: "Skylight curb and roof deck", marks: ["SL", "SP", "GK", "AN", "WS", "JK", "CP", "HD", "WL", "TP", "TT", "TR", "CR", "RF", "RT", "SK", "RD"], hi: ["SK", "RD"],
    text: ["Set the skylight curb on the ring and flash it.",
      "Cover the rafters with the 5/8 in plywood, working from the eaves up. Stagger the joints. Cut the sheets to follow the cone.",
      "Cut the opening for the chimney now, on the back left, where the stove will go."],
    check: "The deck is flat and tight with no gaps wider than 1/8 in. The skylight curb is level." },
  { n: 7, title: "Door, windows and wall sheathing", marks: ["SL", "SP", "GK", "AN", "WS", "JK", "CP", "HD", "WL", "TP", "TT", "TR", "CR", "RF", "RT", "SK", "RD", "WH", "DR", "WN"], hi: ["WH", "DR", "WN"],
    text: ["Sheath the outside of the walls with OSB, leaving the door and window openings.",
      "Set the door and the two windows in the rough openings. Shim, plumb, flash, and fasten.",
      "Fill every gap around the units with low-expansion foam."],
    check: "The door swings and latches without rubbing. The windows open and close freely." },
  { n: 8, title: "Weather barrier and insulation", marks: ["SL", "SP", "GK", "AN", "WS", "JK", "CP", "HD", "WL", "TP", "TT", "CR", "RF", "RT", "RD", "WH", "DR", "WN", "SK", "IN", "WB"], hi: ["IN", "WB"], cut: true,
    text: ["Fill the wall bays and the roof bays with mineral wool. Cut each batt to fit snugly with no gaps.",
      "Wrap the walls in housewrap with taped seams. Cover the roof deck in ice-and-water membrane, lapped and rolled.",
      "Seal every penetration. Roof venting and vapor control follow the engineer's detail."],
    check: "No bays are empty. Every membrane seam is lapped and taped, shingle fashion." },
  { n: 9, title: "Fabric cover and trim", marks: ["SL", "DR", "WN", "SK", "FB", "TM", "TR"], hi: ["FB", "TM"],
    text: ["Fit the 12 wall panels of fabric, then the 24 roof gores from the eaves up to the dome.",
      "Fasten the edges under the base band and the eave fascia. Pull the fabric smooth, with no wrinkles.",
      "Fit the cedar base band and the eave fascia."],
    check: "The cover is tight and drains. No standing water pockets on the roof." },
  { n: 10, title: "Interior, stove and chimney", marks: ["SL", "DR", "WN", "SK", "TM", "TG", "ST", "CH", "HP", "AL", "FU"], hi: ["ST", "CH", "HP", "AL"], cut: true,
    text: ["Cover the inside walls and ceiling with the pine, working from the bottom up.",
      "Set the hearth pad at the stove's listed clearances, then the stove, then the chimney through the roof box. Flash and cap it.",
      "Fit the smoke and carbon monoxide alarms.",
      "Light a small first fire to cure the paint. Check the draft."],
    check: "Clearances match the stove's listing. The alarms test. The chimney top is at least 3 ft above the roof where it passes through and 2 ft above anything within 10 ft." }
];
