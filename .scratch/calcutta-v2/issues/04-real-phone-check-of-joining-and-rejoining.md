# 04: Real-phone check of joining and rejoining

**What to build:** A person tries the deployed app from ticket 03 on real phones and writes down what happened. V1 failed here in ways its tests did not catch, so this check happens before the dry run and does not wait for bidding to exist.

**Blocked by:** 03

**Status:** ready-for-human

- [ ] Create an auction on a laptop and join it from an iPhone in Safari. Close the tab, reopen the link, and confirm you are still yourself.
- [ ] Do the same from an Android phone in Chrome.
- [ ] Send the auction link by text message, open it from the message, and join. Then open the same link in the phone's normal browser and confirm "which one are you?" lets you carry on.
- [ ] Open the link in a private window and confirm you can choose your player.
- [ ] Open the admin link on a second device and confirm it becomes the admin.
- [ ] Lock the phone for five minutes, unlock it, and confirm the lobby is still current.
- [ ] Record the result of each step under a Comments heading in this file. File any failure as a new ticket.
