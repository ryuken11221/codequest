/* CodeQuest — Week 2: Decisions (Days 8–14). */
globalThis.COURSE = globalThis.COURSE || []

globalThis.COURSE.push(
  {
    day: 8,
    week: 2,
    chapter: 'Chapter 4 · IF',
    title: 'Make Python choose',
    objective:
      'Write your first conditional: a colon, an indented block, and == instead of =.',
    minutes: 18,
    hint: 'The colon ends the condition and the line below must be indented — four spaces or one Tab, consistently.',
    extra: 'Book exercises: change the value of x until the message appears, then stops appearing.',
    teach: [
      {
        h: 'A decision, in two lines',
        code: 'x = 41\nif x == 41:\n    print("X does in fact equal 41!")',
        caption:
          'The colon ends the condition. The indented line belongs to the if and runs only when the test is true.',
      },
      {
        h: '== asks, = orders',
        p: '`=` assigns a value to a name. `==` asks whether two values are equal. Mixing them up is the classic first bug in this chapter, and Python will tell you about it — read the message.',
      },
      {
        h: 'When the answer is no',
        code: 'x = 41\nif x == 42:\n    print("X does in fact equal 42!")',
        caption:
          'Nothing prints and nothing breaks. The test was false, the block was skipped, and the program ran out of lines.',
      },
    ],
    quests: [
      {
        id: 'd8-choice',
        type: 'choice',
        prompt: 'In the third example above, `x` is 41 but the test asks about 42. What does the program print?',
        options: ['nothing at all', 'X does in fact equal 41!', 'an error', 'False'],
        answer: 0,
        why: 'A false condition skips its block silently. No print, no error.',
      },
      {
        id: 'd8-blanks',
        type: 'blanks',
        prompt: 'Complete the test so the message prints.',
        code: 'x = 41\nif x %%1%% 41:\n    print("It is 41!")',
        slots: [['==']],
        why: 'Two equals signs compare; one would assign and Python would complain.',
      },
      {
        id: 'd8-order',
        type: 'order',
        prompt: 'Put the lines in a working order.',
        lines: ['x = 41', 'if x > 10:', '    print("Bigger than ten")'],
        why: 'Assign first, test second, and the body stays indented under the if.',
      },
    ],
  },
  {
    day: 9,
    week: 2,
    chapter: 'Chapter 4 · IF/ELSE',
    title: 'Two doors, and one always opens',
    objective:
      'Add the else branch so exactly one path runs, and use it to make a program that reacts either way.',
    minutes: 18,
    hint: '`else:` takes no condition and no parentheses — just the word, a colon, and an indented block.',
    extra: 'Book exercises: change x to 42 and predict the output before running it.',
    teach: [
      {
        h: 'One branch always runs',
        code: 'x = 41\nif x == 41:\n    print("X does in fact equal 41!")\nelse:\n    print("X does NOT equal 41!")',
        caption:
          'Set x to 42 and the second message prints instead. Exactly one of the two branches runs, every single time.',
      },
      {
        h: 'else belongs to its if',
        p: '`else` has no condition of its own: it takes everything the `if` did not. Both keywords sit at the same indentation, and both bodies are indented one level deeper.',
      },
      {
        h: 'A program that answers either way',
        code: 'name = input("Your name: ")\nif name == "John":\n    print("Welcome back, John")\nelse:\n    print(f"Hello, {name}")',
        caption: 'Try it with John, then with your own name. Both runs produce a sensible line.',
      },
    ],
    quests: [
      {
        id: 'd9-predict',
        type: 'predict',
        code: 'x = 42\nif x == 41:\n    print("X does in fact equal 41!")\nelse:\n    print("X does NOT equal 41!")',
        prompt: 'What prints?',
        accept: ['X does NOT equal 41!'],
        why: 'The if is false, so the else branch runs.',
      },
      {
        id: 'd9-order',
        type: 'order',
        prompt: 'Put this password check together.',
        lines: [
          'password = input("Password: ")',
          'if password == "python":',
          '    print("Access granted")',
          'else:',
          '    print("Access denied")',
        ],
        why: 'Ask, test, then the two mutually exclusive bodies. Indentation is what tells Python where each block ends.',
      },
      {
        id: 'd9-type',
        type: 'type',
        prompt: 'Write the line that pairs with `if score > 50:` to handle every other score.',
        accept: ['else:'],
        why: 'else takes no condition. The colon is the whole syntax.',
      },
    ],
  },
  {
    day: 10,
    week: 2,
    chapter: 'Chapter 4 · IF/ELIF',
    title: 'Three or more outcomes',
    objective:
      'Chain conditions with elif, and learn the rule that decides which branch wins: first true, top to bottom.',
    minutes: 18,
    hint: 'elif is written as one word. Only the first true branch runs; everything after it is skipped.',
    extra: 'Book exercises: add a fourth name to the greeting chain and make sure the else still catches strangers.',
    teach: [
      {
        h: 'The chain',
        code: 'name = "John"\nif name == "Bob":\n    print("Hi there Bob!")\nelif name == "John":\n    print("What up John!!")\nelse:\n    print("I don\'t know who you are!")',
        caption:
          'Bob is tested first and fails, so Python moves to the elif. That one passes, and the else is never reached.',
      },
      {
        h: 'First true wins',
        p: 'Branches are checked in order and the first true one runs. Everything after it is skipped — even a branch that would also have been true. Order your elifs from most specific to most general.',
      },
      {
        h: 'As many as you need',
        p: 'A chain can hold ten elifs. If none match, the else runs; drop the else and nothing runs at all.',
      },
    ],
    quests: [
      {
        id: 'd10-predict',
        type: 'predict',
        code: 'name = "Ralph"\nif name == "Bob":\n    print("Hi there Bob!")\nelif name == "John":\n    print("What up John!!")\nelse:\n    print("I do not know who you are!")',
        prompt: 'What prints?',
        accept: ['I do not know who you are!'],
        why: 'Neither test matched, so the else caught it.',
      },
      {
        id: 'd10-blanks',
        type: 'blanks',
        prompt: 'Add the branch that checks a second name.',
        code: 'if name == "Bob":\n    print("Hi Bob")\n%%1%% name == "John":\n    print("Hi John")',
        slots: [['elif']],
        why: 'elif continues the chain; a second if would start a new, unrelated decision.',
      },
      {
        id: 'd10-type',
        type: 'type',
        prompt: 'Write the elif line that checks whether `name` equals "Ada".',
        accept: ['elif name == "Ada":'],
        why: 'One word, one condition, one colon. The indented body follows on the next line.',
      },
    ],
  },
  {
    day: 11,
    week: 2,
    chapter: 'Chapter 4 · AND / OR',
    title: 'Two conditions at once',
    objective:
      'Combine tests with and and or, and learn why Python spells them as words instead of && and ||.',
    minutes: 18,
    hint: '`and` needs both sides true. `or` needs at least one. Check each side on its own first.',
    extra: 'Book exercises: ask for a name and greet only John or Bob, with a stranger branch for everyone else.',
    teach: [
      {
        h: 'and: everything must be true',
        code: 'age = 15\nif age >= 13 and age <= 19:\n    print("Teenager")',
        caption:
          'Both tests must pass. Set age to 20 and nothing prints. Python uses the words and / or — && and || are other languages.',
      },
      {
        h: 'or: one is enough',
        code: 'name = "John"\nif name == "John" or name == "Bob":\n    print("Hi there John or Bob!")',
        caption:
          'Either name passes. If neither matches, the whole condition is false. Note how the book writes it: and for both, or for either.',
      },
      {
        h: 'Read it out loud',
        p: 'When a condition uses both, add brackets so the order is obvious to the next reader — who will be you in three weeks. "Either this, or both of those."',
      },
    ],
    quests: [
      {
        id: 'd11-predict',
        type: 'predict',
        code: 'print(5 > 3 and 2 > 7)',
        prompt: 'What prints?',
        accept: ['False'],
        why: '5 > 3 is true but 2 > 7 is false, and `and` needs both.',
      },
      {
        id: 'd11-blanks',
        type: 'blanks',
        prompt: 'Accept either name.',
        code: 'name = input("Your name: ")\nif name == "John" %%1%% name == "Bob":\n    print("Hi there!")',
        slots: [['or']],
        why: 'or passes when at least one side is true. and would never pass, since one name cannot be both.',
      },
      {
        id: 'd11-choice',
        type: 'choice',
        prompt: 'Which test is true exactly when `year` is divisible by 4?',
        options: ['`year % 4 == 0`', '`year / 4 == 0`', '`year % 4 = 0`', '`year ** 4 == 0`'],
        answer: 0,
        why: 'Modulus gives the remainder, and a remainder of 0 means it divides cleanly.',
      },
    ],
  },
  {
    day: 12,
    week: 2,
    chapter: 'Chapter 4 · String methods',
    title: 'Bend text to your will',
    objective:
      'Use lower, upper, capitalize, title, swapcase, len and rstrip, and know which ones wrap the value.',
    minutes: 20,
    hint: '`len()` goes around the value: `len(name)`. The others hang off it: `name.lower()`.',
    extra: 'Book exercises: run every method from the table on your own name and compare the results.',
    teach: [
      {
        h: 'A short table worth knowing',
        p: '`lower()` all lowercase · `upper()` all caps · `capitalize()` first letter only · `title()` first letter of every word · `swapcase()` flips each letter · `len()` counts characters · `rstrip()` trims spaces at the end.',
      },
      {
        h: 'Methods hang off the value',
        code: 'name = "John Elder"\nprint(name.lower())\nprint(name.upper())\nprint(name.title())',
        caption:
          'They return a new string; the original is untouched unless you assign the result back: name = name.lower().',
      },
      {
        h: 'len() wraps instead',
        code: 'print(len("John"))',
        caption:
          'Four characters, so 4. The book puts it plainly: if a method errors when hung off the end, put the value inside the parentheses instead.',
      },
      {
        h: 'Why title and capitalize differ',
        p: 'On "john elder", `capitalize()` gives "John elder" and `title()` gives "John Elder". Small difference, real difference in output.',
      },
    ],
    quests: [
      {
        id: 'd12-predict-title',
        type: 'predict',
        code: 'print("john elder".title())',
        prompt: 'What prints?',
        accept: ['John Elder'],
        why: 'title() capitalises the first letter of each word.',
      },
      {
        id: 'd12-predict-len',
        type: 'predict',
        code: 'print(len("Ada"))',
        prompt: 'What prints?',
        accept: ['3'],
        why: 'Three characters: A, d, a. len counts characters, not words.',
      },
      {
        id: 'd12-choice',
        type: 'choice',
        prompt: 'Starting from "john elder", what do `capitalize()` and `title()` return?',
        options: [
          'capitalize() gives "John elder"; title() gives "John Elder"',
          'both give "John Elder"',
          'capitalize() gives "JOHN ELDER"; title() gives "John elder"',
          'title() gives "John elder"',
        ],
        answer: 0,
        why: 'capitalize touches only the first letter of the string; title touches every word.',
      },
    ],
  },
  {
    day: 13,
    week: 2,
    chapter: 'Chapter 4 · Case-insensitive input',
    title: 'LEFT, Left and left',
    objective:
      'Fix the case-sensitivity trap the moment input arrives, and sketch the adventure game you build tomorrow.',
    minutes: 20,
    hint: 'Put `.lower()` directly after `input(...)`: `direction = input("Left or right? ").lower()`.',
    extra: 'Book exercises: print a name in lower, upper and title, then read the same name back from input.',
    teach: [
      {
        h: 'Computers are literal',
        p: '"left" is not "LEFT" and not "Left". Compare raw input to lowercase text and a user who holds shift gets told they are wrong. The book calls this out before you build anything with input().',
      },
      {
        h: 'Normalise at the door',
        code: 'direction = input("Left or right? ").lower()\nif direction == "left":\n    print("You find the Python Princess.")\nelse:\n    print("You fall into a pit of snakes.")',
        caption:
          'The .lower() runs on the value input() returned, so every comparison afterwards is against lowercase text.',
      },
      {
        h: 'Plan before you type',
        p: 'One question, two answers, one good ending. Write the three outcomes in English first, then give each one a branch. That plan is what you will code tomorrow.',
      },
    ],
    quests: [
      {
        id: 'd13-predict',
        type: 'predict',
        code: 'print("LEFT".lower())',
        prompt: 'What prints?',
        accept: ['left'],
        why: 'lower() returns a new lowercase string.',
      },
      {
        id: 'd13-type',
        type: 'type',
        prompt: 'Write the line that asks `Left or right? ` and stores the lowercased answer in `direction`.',
        accept: ['direction = input("Left or right? ").lower()'],
        why: 'input() reads the text; .lower() normalises it before it is stored.',
      },
      {
        id: 'd13-choice',
        type: 'choice',
        prompt: 'Why does the book lowercase input straight away?',
        options: [
          'So LEFT, Left and left all match the same test',
          'Lowercase input runs faster',
          'Python can only compare lowercase strings',
          'It prevents errors in input()',
        ],
        answer: 0,
        why: 'It is about matching, not speed: one normalised form makes one test enough.',
      },
    ],
  },
  {
    day: 14,
    week: 2,
    chapter: 'Chapter 4 · Choose your own adventure',
    title: 'Boss day: the Python Princess',
    objective:
      'Use everything from Week 2 to build the book\'s choose-your-own-adventure game, then extend it with a riddle.',
    minutes: 30,
    boss: true,
    hint: 'The chain is if / elif / else. Each branch prints one complete sentence, and the else catches anything that is not a door.',
    extra: 'Book exercises: add a third door, then a second question behind the left door.',
    teach: [
      {
        h: 'The game',
        p: 'The book\'s premise: you stand in front of two doors. One leads left, one right. One choice finds the Python Princess, the other ends badly. Keep it to one question for now — an adventure that sprawls is an adventure you never finish.',
      },
      {
        h: 'The whole program',
        code: 'name = input("Your name: ").lower()\ndirection = input("Left or right? ").lower()\n\nif direction == "left":\n    print(f"{name} opens the left door and finds the Python Princess!")\nelif direction == "right":\n    print(f"{name} opens the right door and falls into a pit of snakes.")\nelse:\n    print(f"{name}, that was not a door. Try again.")',
        caption:
          'Two inputs, one chain, three endings. Notice the else doing real work: it is the error handling for a user who types "banana".',
      },
      {
        h: 'Test it like a stranger',
        p: 'Run it four times: LEFT, Left, left, and banana. If all four behave, the program is finished. If you only ever test "left", you have tested one quarter of it.',
      },
      {
        h: 'Make it yours',
        p: 'Behind the left door, add a riddle with two possible answers. Give each answer its own branch and comment above each one. That is your extension for today, and it is the habit that turns exercises into games.',
      },
    ],
    quests: [
      {
        id: 'd14-predict',
        type: 'predict',
        code: 'name = input("Your name: ").lower()\ndirection = input("Left or right? ").lower()\n\nif direction == "left":\n    print(f"{name} opens the left door and finds the Python Princess!")\nelif direction == "right":\n    print(f"{name} opens the right door and falls into a pit of snakes.")\nelse:\n    print(f"{name}, that was not a door. Try again.")',
        prompt: 'The user types `Sam` for the name and `RIGHT` for the direction. What prints?',
        accept: ['sam opens the right door and falls into a pit of snakes.'],
        why: 'Both inputs were lowercased, so the printed name is "sam" and RIGHT matched the right-door branch.',
      },
      {
        id: 'd14-debug',
        type: 'debug',
        prompt: 'The adventure will not run. Pick the line that fixes it.',
        code: 'direction = input("Left or right? ").lower()\nif direction == "left"\n    print("Princess!")\nelif direction == "right":\n    print("Snakes!")',
        options: [
          'if direction == "left":',
          'if direction = "left":',
          'if (direction == "left")',
          'if direction == "left",:',
        ],
        answer: 0,
        why: 'The missing colon after the condition is a SyntaxError. A single = would assign instead of compare.',
      },
      {
        id: 'd14-type',
        type: 'type',
        prompt: 'Write the elif line that handles `direction == "right"`.',
        accept: ['elif direction == "right":'],
        why: 'elif keeps the chain together; a fresh if would test the right door even after the left one matched.',
      },
      {
        id: 'd14-project',
        type: 'project',
        prompt: 'Build the adventure in your own terminal. Run it with capitals, lowercase and nonsense, then add the riddle.',
        checklist: [
          'Both inputs are lowercased the moment they arrive',
          'The left door has its own ending',
          'The right door has its own ending',
          'The else branch handles anything that is not a door',
          'Ran all three cases (left, right, nonsense) and saw the right ending each time',
          'Added one extra question behind a door',
        ],
        why: 'Two weeks in, you have a real program with branches. Week 3 gives you lists and loops, and the games get bigger.',
      },
    ],
  },
)
