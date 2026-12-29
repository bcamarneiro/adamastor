# Product

<!-- impeccable:product-schema 1 -->

<!-- Written from the repository on 2026-12-29, without an interview. Items marked (inferred) were not confirmed by the owner. -->

## Platform

web

## Users

People in Portugal who voted (or could have) and want to know who represents them. The usual visit is one question, on a phone: "who are the deputies for where I live, and what have they done?" (inferred from the postal-code entry point).

Secondary: journalists, teachers and people in associations who need a number with its source (inferred).

## Product Purpose

Debaixo d'olho takes what the Assembleia da República publishes about its 230 deputies (plenary attendance, initiatives, votes by parliamentary group) and makes it findable by postal code, name, party or district. It works when somebody finds their deputies in under a minute and can check each number at its source.

## Positioning

It starts from the reader's postal code, not from the Parliament's structure, and every number carries a link to the parlamento.pt record it came from. It shows counts and does not grade or rank anyone.

## Operating Context

- Data is synced daily from parlamento.pt into Supabase.
- Current legislature: XVII. A legislature filter applies to every total.
- Votes are recorded by parliamentary group. Individual votes are public only in nominal votes, and the interface must say so.
- Open source, MIT, hosted on Vercel.

## Capabilities and Constraints

- Postal code to electoral circle; some postal codes cross a border and need a choice.
- Pages: home, deputies by circle, deputy record, full list, parties, districts, comparisons, votes, initiatives, parliament, methodology, mission, about, contribute, privacy.
- Numbers that are missing are shown as missing, never as zero.
- "Falta justificada" and "missão parlamentar" are authorised absences and are named apart from unjustified ones.
- Terminology follows the Assembleia: deputado, círculo eleitoral, grupo parlamentar, iniciativa, reunião plenária.

## Brand Commitments

- Name: Debaixo d'olho.
- An eye is the mark. Two incompatible drawings of it exist today; one must survive (its drawing is open).
- Voice: European Portuguese, informal "tu", plain sentences, no accusation.

## Evidence on Hand

- Live data for 230 deputies, 10 parties and 22 circles.
- Official deputy portraits from parlamento.pt.
- No testimonials, press, or usage numbers. Do not invent any.

## Product Principles

1. The reader's own deputies come first.
2. Every number has its source one tap away.
3. No party is favoured: order is by size, then alphabetical, or alphabetical only. Party colours identify, they never judge, and no interface colour may be read as a party's.
4. Counts, not verdicts: no grades, no rankings, no red and green for good and bad deputies.
5. Say what the data cannot show.

## Accessibility & Inclusion

WCAG 2.2 AA. Party identity and vote direction are never carried by colour alone. Readable at 390 px and on a slow connection.
