# Poker Clock

A tournament clock for one organizer running a home poker game: it times the blind levels and tracks the money in play.

## Language

### Levels

**Blind level**:
One period of play with fixed small blind, big blind and ante, lasting a set duration.
_Avoid_: Round, stage

**Blind structure**:
The ordered list of blind levels for a tournament.
_Avoid_: Schedule, blind schedule

**Preset**:
A named, built-in blind structure the organizer can switch to.
_Avoid_: Template, default structure

**Current level**:
The blind level whose clock is running or paused now.

**Final level**:
The last blind level in the blind structure; the clock does not advance past it.

**Tournament over**:
The final level's clock has run out; the current blinds pulse red until the clock is reset.
_Avoid_: Final alert, blind change alert

**Blind change alert**:
The warning that the current level is about to end: the clock turns red with 10 seconds or less left.
_Avoid_: Warning, notification

### Money

**Entry**:
A player paying into the tournament, either a buy-in or a rebuy.

**Buy-in**:
A player's first entry, at the buy-in amount.
_Avoid_: Entry fee

**Rebuy**:
An extra entry by a player who has busted, at the rebuy amount.
_Avoid_: Re-entry, add-on

**Rent**:
A fixed amount taken out of the money in play before prizes, such as the cost of the venue.
_Avoid_: Rake, fee

**Prize pool**:
The money paid out as prizes: all entries minus rent, never below zero.
_Avoid_: Pot, total

**Prize distribution**:
How the prize pool is split between first, second and third place, either as percentages that sum to 100 or as fixed amounts.
_Avoid_: Payout structure, payouts

### People

**Organizer**:
The person running the tournament and operating the clock.
_Avoid_: Host, admin, dealer
