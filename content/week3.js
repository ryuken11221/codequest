/* CodeQuest — Week 3: Lists and loops (Days 15–21). */
globalThis.COURSE = globalThis.COURSE || []

globalThis.COURSE.push(
  {
    day: 15,
    week: 3,
    chapter: 'Chapter 5 · Lists',
    title: 'A row of values',
    objective:
      'Create a list, read items out of it by index, and get comfortable with the fact that counting starts at zero.',
    minutes: 18,
    hint: 'The first item is index 0. The fourth item is index 3 — subtract one from the position you count to.',
    extra: 'Book exercises: build a list of your friends and print the first and last of them.',
    teach: [
      {
        h: 'Square brackets, commas',
        code: 'names = ["John", "Tim", "Mary", "Beatrice", "Bluto"]\nprint(names[0])\nprint(names[2])',
        caption:
          'A list holds several values in order. You read one with the list name and an index in square brackets.',
      },
      {
        h: 'The first item is zero',
        p: 'The book makes a point of this: index 0 is John, 1 is Tim, 2 is Mary. Five items means the last index is 4 — asking for `names[5]` raises IndexError and stops the program.',
      },
      {
        h: 'Lists hold anything',
        code: 'mixed = ["Ada", 36, 1.75, True]\nprint(mixed[1] + 4)',
        caption:
          'Text, an integer, a float and a boolean in one list. This prints 40, because mixed[1] is the number 36.',
      },
      {
        h: 'Counting from the end',
        code: 'names = ["John", "Tim", "Mary"]\nprint(names[-1])',
        caption: 'A negative index counts backwards, so -1 is the last item. The book sticks to positive indexes; this is a bonus.',
      },
    ],
    quests: [
      {
        id: 'd15-predict',
        type: 'predict',
        code: 'names = ["John", "Tim", "Mary", "Beatrice", "Bluto"]\nprint(names[2])',
        prompt: 'What prints?',
        accept: ['Mary'],
        why: 'Index 0 is John, 1 is Tim, 2 is Mary.',
      },
      {
        id: 'd15-choice',
        type: 'choice',
        prompt: 'Which index reaches the very first item of a list?',
        options: ['0', '1', '-0', 'first'],
        answer: 0,
        why: 'Python lists are zero-indexed: the first item lives at 0.',
      },
      {
        id: 'd15-blanks',
        type: 'blanks',
        prompt: 'Print the fourth item of `names`.',
        code: 'print(names[%%1%%])',
        slots: [['3']],
        why: 'Fourth position, index 3. Off-by-one is the most common list bug there is.',
      },
    ],
  },
  {
    day: 16,
    week: 3,
    chapter: 'Chapter 5 · Changing lists',
    title: 'Add, remove, rearrange',
    objective:
      'Grow and shrink a list with append, insert, remove and pop, and build one from scratch with list().',
    minutes: 20,
    hint: '`remove()` takes the value; `pop()` takes the position. Both change the list in place.',
    extra: 'Book exercises: add two names to your list, remove one, then print the list after each change.',
    teach: [
      {
        h: 'append puts one on the end',
        code: 'names = ["John", "Tim", "Mary"]\nnames.append("Ada")\nprint(names)',
        caption: "Python shows the whole list: ['John', 'Tim', 'Mary', 'Ada'].",
      },
      {
        h: 'Two ways to delete',
        code: 'names = ["John", "Tim", "Mary"]\nnames.remove("Tim")\nnames.pop(0)\nprint(names)',
        caption:
          "remove() deletes the value you name; pop(0) deletes by position. Both edit the list itself — no assignment needed.",
      },
      {
        h: 'Build one from anything',
        code: 'letters = list("abc")\nprint(letters)',
        caption:
          "['a', 'b', 'c']. list() turns something walkable into a list, and insert(1, 'x') slots a value in at a position.",
      },
    ],
    quests: [
      {
        id: 'd16-predict',
        type: 'predict',
        code: 'names = ["John", "Tim"]\nnames.append("Mary")\nprint(names)',
        prompt: 'What prints? Type it exactly as Python shows it.',
        accept: ["['John', 'Tim', 'Mary']"],
        why: 'append added Mary to the end, and printing a list shows its bracketed contents.',
      },
      {
        id: 'd16-choice',
        type: 'choice',
        prompt: 'Which line removes the value "Tim" from a list called `names`?',
        options: ['`names.remove("Tim")`', '`names.pop("Tim")`', '`del names["Tim"]`', '`names = "Tim"`'],
        answer: 0,
        why: 'remove takes the value. pop takes an index, so pop("Tim") would fail. The last line throws the whole list away.',
      },
      {
        id: 'd16-order',
        type: 'order',
        prompt: 'Put this list edit in order, so the final print shows all three names.',
        lines: ['names = ["John", "Tim"]', 'names.append("Mary")', 'print(names)'],
        why: 'Create, change, then print. Order matters because each line runs immediately.',
      },
    ],
  },
  {
    day: 17,
    week: 3,
    chapter: 'Chapter 5 · Nested lists',
    title: 'Lists inside lists',
    objective:
      'Read values out of a list of lists with two indexes, and preview the loop that will print one row at a time.',
    minutes: 18,
    hint: 'The first pair of brackets picks the row, the second picks the item inside that row.',
    extra: 'Book exercises: make a list of two lists of numbers, then print one number from each row.',
    teach: [
      {
        h: 'Two indexes',
        code: 'teams = [["Ada", "Grace"], ["Linus", "Margaret"]]\nprint(teams[1][0])',
        caption: 'Row 1, item 0 — Linus. The book calls these multi-dimensional lists; a table is the usual way to picture one.',
      },
      {
        h: 'Why you will want them',
        p: 'A grid, a game board, a week of tasks, rows out of a spreadsheet: all lists of rows. Once this clicks, a lot of real data stops looking complicated.',
      },
      {
        h: 'A loop, one day early',
        code: 'names = ["John", "Tim", "Mary"]\nfor name in names:\n    print(name)',
        caption:
          'Three lines of output from three lines of code, with no repeated print calls. Tomorrow explains exactly why this works.',
      },
    ],
    quests: [
      {
        id: 'd17-predict',
        type: 'predict',
        code: 'teams = [["Ada", "Grace"], ["Linus", "Margaret"]]\nprint(teams[0][1])',
        prompt: 'What prints?',
        accept: ['Grace'],
        why: 'Row 0 is ["Ada", "Grace"], and index 1 inside it is Grace.',
      },
      {
        id: 'd17-blanks',
        type: 'blanks',
        prompt: 'Print the name Margaret.',
        code: 'teams = [["Ada", "Grace"], ["Linus", "Margaret"]]\nprint(teams[%%1%%][1])',
        slots: [['1']],
        why: 'Margaret is in row 1, and row 0 holds Ada and Grace.',
      },
      {
        id: 'd17-choice',
        type: 'choice',
        prompt: 'The loop prints one name per pass over a three-item list. How many lines of output appear?',
        options: ['3', '1', '0', '4'],
        answer: 0,
        why: 'One pass per item, one print per pass: three lines.',
      },
    ],
  },
  {
    day: 18,
    week: 3,
    chapter: 'Chapter 5 · Exercises',
    title: 'List drills',
    objective:
      'Work four of the book\'s Chapter 5 exercises as quests, and practise running your code after every single line.',
    minutes: 25,
    hint: 'Write the goal in English, then write the data, then one line of code. Run it before adding the next line.',
    extra: 'Book exercises: do the rest of Chapter 5 from scratch, without copying the examples.',
    teach: [
      {
        h: 'Exercises are the lesson',
        p: 'The book is blunt about this: write the exercises from scratch, do not copy the examples and tweak them. Reading code feels like learning it. Writing it is learning it.',
      },
      {
        h: 'Attack one in small pieces',
        p: 'Say the goal out loud. Create the data. Write one line. Run it. Add the next line. Run again. Beginners write forty lines and then run once — that is how a typo becomes an hour of mystery.',
      },
      {
        h: 'The list toolbox so far',
        code: 'names = ["John", "Tim", "Mary"]\nprint(names[0])\nnames.append("Ada")\nnames.remove("Tim")\nprint(names)',
        caption: 'Index to read, append to add, remove to delete. That is 80 per cent of everyday list work.',
      },
    ],
    quests: [
      {
        id: 'd18-blanks',
        type: 'blanks',
        prompt: 'Print only the middle name, Tim.',
        code: 'names = ["John", "Tim", "Mary"]\nprint(names[%%1%%])',
        slots: [['1']],
        why: 'Tim sits at index 1, between John (0) and Mary (2).',
      },
      {
        id: 'd18-choice',
        type: 'choice',
        prompt: 'A list holds four items. Which line raises an IndexError?',
        options: ['`print(items[4])`', '`print(items[3])`', '`print(items[0])`', '`print(items[-1])`'],
        answer: 0,
        why: 'Four items live at 0, 1, 2 and 3. Index 4 is one past the end.',
      },
      {
        id: 'd18-project',
        type: 'project',
        prompt: 'Do the Chapter 5 exercise set in your own editor: friends, phone-style data, nested rows.',
        checklist: [
          'Made a list of five friends and printed the first one',
          'Printed the last one using index 4 or -1',
          'Removed one name and printed the list again',
          'Added a new name with append() and printed it',
          'Made a list of two lists and printed one value from the second row',
        ],
        why: 'Five small programs beat one big one. This is the drill that makes lists automatic.',
      },
    ],
  },
  {
    day: 19,
    week: 3,
    chapter: 'Chapter 6 · While loops',
    title: 'Keep going until it stops',
    objective:
      'Write a while loop, make it end, and understand exactly why an infinite loop happens.',
    minutes: 20,
    hint: 'Something inside the loop has to move the condition toward false. That something is usually `count -= 1` or `count += 1`.',
    extra: 'Book exercises: count from 10 down to 1, then print a different message on the way down.',
    teach: [
      {
        h: 'Repeat while a test passes',
        code: 'count = 3\nwhile count > 0:\n    print(count)\n    count -= 1\nprint("Liftoff!")',
        caption:
          'Prints 3, 2, 1, Liftoff!. The condition is checked before every pass, and count -= 1 is what eventually ends it.',
      },
      {
        h: 'The infinite loop',
        p: 'Delete `count -= 1` and the loop prints 3 forever, until you press Ctrl+C in the terminal. Every while loop needs a line inside it that moves the condition toward false. The book warns about this one early because it is the mistake everyone makes.',
      },
      {
        h: 'Collecting along the way',
        code: 'total = 0\nnumber = 1\nwhile number <= 5:\n    total += number\n    number += 1\nprint(total)',
        caption: 'Prints 15. One variable walks 1 to 5 while the other collects the sum — the pattern behind most while loops you will write.',
      },
    ],
    quests: [
      {
        id: 'd19-choice',
        type: 'choice',
        prompt: 'In the countdown loop (`count = 3`), what is the very first line printed?',
        options: ['3', '2', '1', 'Liftoff!'],
        answer: 0,
        why: 'The condition is checked first, then the body runs with the current value of count.',
      },
      {
        id: 'd19-debug',
        type: 'debug',
        prompt: 'This loop never ends. Pick the line that fixes it.',
        code: 'count = 3\nwhile count > 0:\n    print(count)',
        options: ['count -= 1 inside the loop', 'while count < 0:', 'print(count) moved outside the loop', 'count == 3'],
        answer: 0,
        why: 'Nothing changes count, so count > 0 stays true forever. Decrementing it gives the loop a way out.',
      },
      {
        id: 'd19-predict',
        type: 'predict',
        code: 'total = 0\nnumber = 1\nwhile number <= 5:\n    total += number\n    number += 1\nprint(total)',
        prompt: 'What prints?',
        accept: ['15'],
        why: '1 + 2 + 3 + 4 + 5 = 15. Trace it once by hand and the pattern sticks.',
      },
    ],
  },
  {
    day: 20,
    week: 3,
    chapter: 'Chapter 6 · For, break, continue',
    title: 'For loops and early exits',
    objective:
      'Walk a range with for, leave a loop early with break, skip a pass with continue, and recognise pass and loop-else.',
    minutes: 22,
    hint: '`range(1, 6)` stops before 6. So it counts 1, 2, 3, 4, 5 — five numbers.',
    extra: 'Book exercises: print every number from 1 to 100 with a for loop, then only the even ones.',
    teach: [
      {
        h: 'for walks a collection',
        code: 'for number in range(1, 6):\n    print(number)',
        caption:
          'range(1, 6) counts 1, 2, 3, 4, 5 — the stop value is never included. for also walks strings and lists directly.',
      },
      {
        h: 'break stops, continue skips',
        code: 'for number in range(1, 10):\n    if number == 4:\n        break\n    print(number)',
        caption: 'Prints 1, 2, 3 and then leaves the loop entirely. Swap break for continue and it prints everything except 4.',
      },
      {
        h: 'else and pass',
        p: 'A loop can carry an `else:` that runs only when the loop finished without hitting break. `pass` does nothing at all — useful as a placeholder while you sketch a branch you have not written yet.',
      },
    ],
    quests: [
      {
        id: 'd20-choice-count',
        type: 'choice',
        prompt: 'How many numbers does `range(1, 6)` produce?',
        options: ['5', '6', '4', 'infinite'],
        answer: 0,
        why: 'It counts 1 through 5. The end value is a stopping point, not an included item.',
      },
      {
        id: 'd20-choice-break',
        type: 'choice',
        prompt: 'Inside a loop, what is the difference between `break` and `continue`?',
        options: [
          'break leaves the loop; continue skips to the next pass',
          'break skips one pass; continue leaves the loop',
          'both leave the loop',
          'break only works in while loops',
        ],
        answer: 0,
        why: 'break ends the loop immediately. continue jumps back to the top for the next item.',
      },
      {
        id: 'd20-blanks',
        type: 'blanks',
        prompt: 'Fill in the function that produces the numbers 1 to 5.',
        code: 'for number in %%1%%(1, 6):\n    print(number)',
        slots: [['range']],
        why: 'range(start, stop) builds the sequence for the loop to walk.',
      },
    ],
  },
  {
    day: 21,
    week: 3,
    chapter: 'Chapter 6 · FizzBuzz',
    title: 'Boss day: FizzBuzz',
    objective:
      'Combine a for loop, modulus and a conditional chain into the most famous interview exercise there is.',
    minutes: 30,
    boss: true,
    hint: 'Test both divisors first. 15 is divisible by 3 and by 5, and the first matching branch wins.',
    extra: 'Book exercises: run it to 100, then change the words and the divisors and run it again.',
    teach: [
      {
        h: 'The rules',
        p: 'For every number from 1 to 100: print Fizz if it divides by 3, Buzz if it divides by 5, FizzBuzz if it divides by both, otherwise print the number. The book uses this to weld loops, modulus and branching together.',
      },
      {
        h: 'Divisible means remainder zero',
        code: 'number = 9\nif number % 3 == 0:\n    print("Fizz")',
        caption: '9 ÷ 3 leaves nothing over, so the test passes. Modulus is the whole trick.',
      },
      {
        h: 'The finished loop',
        code: 'for number in range(1, 16):\n    if number % 3 == 0 and number % 5 == 0:\n        print("FizzBuzz")\n    elif number % 3 == 0:\n        print("Fizz")\n    elif number % 5 == 0:\n        print("Buzz")\n    else:\n        print(number)',
        caption:
          'The both-divisors test must come first. Otherwise 15 matches the Fizz branch and the FizzBuzz branch never runs.',
      },
    ],
    quests: [
      {
        id: 'd21-predict-mod',
        type: 'predict',
        code: 'print(35 % 5)',
        prompt: 'What prints?',
        accept: ['0'],
        why: 'Five divides 35 exactly, so the remainder is 0 — the test for "Buzz".',
      },
      {
        id: 'd21-predict-15',
        type: 'predict',
        code: 'number = 15\nif number % 3 == 0 and number % 5 == 0:\n    print("FizzBuzz")\nelif number % 3 == 0:\n    print("Fizz")\nelif number % 5 == 0:\n    print("Buzz")\nelse:\n    print(number)',
        prompt: 'What prints?',
        accept: ['FizzBuzz'],
        why: '15 divides by both, so the first branch wins.',
      },
      {
        id: 'd21-order',
        type: 'order',
        prompt: 'Put one pass of the loop together, for a number that is divisible by 3 but not 5.',
        lines: ['for number in range(1, 101):', '    if number % 3 == 0 and number % 5 == 0:', '        print("FizzBuzz")', '    elif number % 3 == 0:', '        print("Fizz")'],
        why: 'Loop first, then the both-divisors test, then the single-divisor test. Indentation is what nests them.',
      },
      {
        id: 'd21-project',
        type: 'project',
        prompt: 'Write FizzBuzz yourself, run it to 100, and check 15, 30 and 45 especially.',
        checklist: [
          'Used a for loop over range(1, 101)',
          'Tested divisibility by 3 and 5 together before either test alone',
          'Printed Fizz, Buzz, FizzBuzz and the plain number correctly',
          'Ran it and checked that 15 and 30 print FizzBuzz',
          'Changed the words and divisors once, just to prove you own the code',
        ],
        why: 'Three weeks of Python in one exercise: variables, math, conditionals, loops and modulus. Next week you wrap these into functions.',
      },
    ],
  },
)
