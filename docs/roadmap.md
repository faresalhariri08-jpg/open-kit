# Expansion roadmap

Open Kit currently lists 1,500 operational tools. The numbered catalog tracks 1,500 proposals, of which 1,497 map to working routes. Three original utilities add routes beyond the numbered proposals.

| Deferred catalog entry | Dependency |
| --- | --- |
| Audio recording from microphone | A narrow microphone policy for the recording route and device-level recording tests. |
| DNS lookup | A resolver endpoint and an explicit network request that discloses where the submitted name goes. |
| Public IP address and network information lookup | A documented endpoint with a clear description of the source and precision of returned information. |

Run `npm run catalog:status -- --list-pending` for the current mapping. Add routes after verifying their implementation and representative test fixtures.
