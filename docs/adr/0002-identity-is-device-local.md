# Who you are is remembered by your device, not by the auction

There are no accounts, no sign-in and no shared record of which device holds which player. A device simply remembers "in this auction I am this player"; a device with no memory asks "which one are you?" and takes the answer at face value. The same applies to the admin: opening the private admin link is what makes a device the admin.

We chose this deliberately. V1 tracked claims as shared state (which name was taken, by which device) and that was the source of its worst live failures: players locked out after closing a tab, claims wiped by undo. The groups using this are family and friends on a call together, so the protection that claim-tracking buys is not worth the failure modes it brings.

## Consequences

- Anyone with the auction link can say they are any player, and anyone with the admin link is the admin. This is accepted. Do not "fix" it by adding locks, claims or presence tracking without revisiting this decision.
- Rejoining cannot fail: the worst case is being asked who you are again.
- Two devices can be the same player at once. Turn order and the action list keep this harmless.
