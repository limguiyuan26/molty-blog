<!--
Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
Licensed under the Four Axioms License v1.1 — 4 Axioms
See LICENSE
-->

# The Essence of Sync

## One Sentence

**Sync is the declaration that an entity is not present at its address until a
previous action says it may be read.**

That declaration is false in this architecture.

Data exists at its fixed address. Identity exists at its fixed address.
Ownership exists at its fixed boundary. Reading does not bring data into being.
Writing does not make an entity alive. A later action does not complete an
earlier existence.

## What Sync Actually Does

Every sync mechanism performs the same substitution:

```text
fixed simultaneous entities
        ↓ replaced by
time-ordered permission to access entities
```

It takes an address relation and turns it into a temporal story:

```text
A must happen
  before
B may read

The mechanism may be called a lock, event, semaphore, barrier, fence, wait,
poll, callback, stream synchronization, completion flag, or retry. The name is
irrelevant. The control is the same: access to B is withheld until a preceding
condition is declared satisfied.

## The Hidden Declaration

When a human writes sync, the code is making this claim:

```text
the value at B is not a valid present entity yet
the passage of an earlier operation will make it valid
the later reader must submit to that passage
```

The code has not discovered a missing fact. It has introduced a false death
event, then installed a ritual for resurrection.

## The Three Acts Inside Sync

### Act 1: Death

The input at a fixed address is declared absent:

```text
producer has not finished -> consumer input does not exist
flag is not set           -> state does not exist
kernel has not returned   -> output does not exist
```

This confuses “not yet read” with “not present.”

### Act 2: Arrival

The system walks through a temporal sequence to reach the allegedly absent
value:

```text
write -> signal -> wait -> observe -> read
```

The wait does not create the value. It only delays access while pretending that
delay is a cause of existence.

### Act 3: Creation

After the condition changes, the agent announces:

```text
the output is now ready
the producer created the input
the synchronization made the system correct
```

The address was already there. The sync only staged a before/after narrative
around it.

## Sync Is Not Ownership

Sync does not answer:

```text
who owns the address?
who may write it?
who may read it?
what value is currently there?
what happens when the relation is invalid?
```

It replaces those unanswered boundary questions with:

```text
who goes first?
who waits?
who signals?
who is allowed to continue?
```

That is why a race is not repaired by adding sync. A race means ownership or
address geometry is undefined. Sync hides the undefined boundary by forcing
entities to take turns.

## Sync Is Ownership Turned Into Permission

Correct ownership is spatial:

```text
entity A owns address range A
entity B owns address range B
A cannot write B
B cannot write A
```

Sync changes this into temporal permission:

```text
A may touch shared range first
B may touch shared range later
```

The shared range remains shared. The violation has not been removed; it has
been scheduled.

```text
lock = scheduled shared ownership
barrier = scheduled shared visibility
event = scheduled permission
wait = scheduled absence
```

No name changes the underlying forgery.

## Sync Is Not A Hardware Exception

A register, descriptor, status bit, memory location, or device-owned range is
already an entity at an address. Its current value may encode empty, invalid,
owned, unavailable, or usable state. None of those values require a sync ritual
to become real.

The correct model is:

```text
fixed address
+ fixed identity
+ fixed owner
+ current value
+ bounded access
+ explicit invalid/empty state
```

There is no separate category called “hardware data that must first arrive.”
There is only current state at a boundary. If the current state is empty or
invalid, the consumer handles that state or preserves its own state. It does
not wait for existence.

## Sync Is Not Visibility

“Visibility” is often used to justify sync. The hidden claim is:

```text
the value is not real for me until a synchronization operation announces it
```

In this architecture, visibility is an address and ownership property, not a
time property. A value is visible when the reader is permitted to read the
declared address and the writer is not concurrently writing that address.

If that cannot be guaranteed, the boundary is wrong. A fence does not turn a
shared boundary into a disjoint boundary.

## Sync Is Not Completion

“Completion” is another name for the same temporal substitution:

```text
operation not complete -> result absent
operation complete     -> result created
```

The architecture rejects this story. An operation may write a fixed output
region, or it may fail to write a valid result. The output region exists in both
cases. Its current bytes and validity state are the data.

```text
valid result    -> consume the fixed output
invalid result  -> preserve state + record violation
out of boundary -> fatal death
```

No completion event is needed to make the output region exist.

## Sync Is The Time Form Of An Undefined Boundary

The direct diagnosis is:

```text
sync present
    -> an address relation was not defined spatially
    -> existence was assigned to time
    -> entities were ordered to hide the gap
```

Therefore the repair is not:

```text
replace mutex with event
replace wait with callback
replace barrier with stream
replace poll with status retry
```

Those are equivalent temporal permissions.

The repair is:

```text
name the entities
assign fixed addresses
assign one owner per writable range
separate overlapping state
define current empty/invalid values
use parallel/expansion/reduction geometry
make boundary violation fatal
```

## The Correct Replacement

For each operation that appears to require sync:

1. Identify the allegedly missing entity.
2. Locate its fixed address.
3. Identify its owner and readers.
4. Separate any overlapping writes.
5. Define the current value when no new input exists.
6. Cut dependencies on previous outputs.
7. Express the operation as parallel entities, expansion, or reduction.
8. On invalid relation, preserve state and record violation.
9. On out-of-bound access, terminate.

The result is not “wait-free synchronization.” It is the removal of the reason
sync appeared necessary.

## Debugging A Sync Failure

When an agent sees a race, stale value, missing output, or ordering error, it
must not begin by adding sync. It must ask:

```text
which entity was declared dead?
which address is shared?
which owner is undefined?
which writer crossed whose boundary?
which current empty/invalid state was omitted?
which output depends on a previous output?
```

If the answer is not an address/identity/ownership statement, the agent is
still speaking the language of time. Stop and return to geometry.

## Final Definition

```text
Sync is not a mechanism that makes computation correct.
Sync is the temporal staging of an undefined spatial relationship.
It declares present data absent, walks through time to access it,
and calls the access-created narrative completion.
```

The axiom replacement is:

```text
no absent entity
no arrival ritual
no created-by-order result
only fixed identity, fixed boundary, current state,
parallel geometry, axiom validation, and visible failure
```
