/* CodeQuest — Week 1: Foundations (Days 1–7).
 *
 * Shape of a day:
 *   { day, week, chapter, title, objective, minutes, boss?, hint, extra,
 *     teach: [{ h, p?, code?, caption? }],
 *     quests: [{ id, type, prompt, why, ... }] }
 * Quest types: choice, blanks, type, order, predict, debug, project.
 * See AGENTS.md before adding or editing a day.
 */
globalThis.COURSE = globalThis.COURSE || []

globalThis.COURSE.push(
  {
    day: 1,
    week: 1,
    chapter: 'Chapter 1 · Setup',
    title: 'Get your coding desk ready',
    objective:
      'Install or find Python 3, pick a plain text editor, and run one file from a terminal. Fifteen minutes of setup now saves a week of confusion.',
    minutes: 15,
    hint: 'On a Mac the command is usually `python3`, on Windows it is `python`. If the terminal answers with a version starting with 3, you are ready.',
    extra:
      'Nothing to code yet. If you already had Python installed, skip straight to Day 2.',
    teach: [
      {
        h: 'Three tools, one job',
        p: 'Python runs your code, a plain text editor writes it, and a terminal launches it. You do not need an IDE, an account, or anything paid. On a Mac the terminal is already in Applications → Utilities. On Windows, install Git Bash and click Next through every installer screen — the book recommends exactly that.',
      },
      {
        h: 'Check the version you have',
        code: 'python3 --version',
        caption:
          'Mac and Linux: python3. Windows: python --version. You want a version starting with 3 — anything starting with 2 is from a dead era and the book tells you to upgrade.',
      },
      {
        h: 'Save it, then run the file',
        code: 'cd /c/code\npython hello.py',
        caption:
          'python file_name.py runs a file. On a Mac the command is usually python3 file_name.py. The cd line moves the terminal into the folder that holds your file.',
      },
      {
        h: 'Keep the editor boring',
        p: 'Sublime Text is the book\'s pick and it is freeware. Notepad and TextEdit work too. What you must avoid is a word processor, which quietly saves curly quotes that Python cannot read. Every file for this course ends in `.py`.',
      },
    ],
    quests: [
      {
        id: 'd1-run',
        type: 'choice',
        prompt: 'You saved `hello.py` inside `/c/code` and opened a terminal. Which command runs it?',
        options: ['`python hello.py`', '`hello.py`', '`run hello.py`', '`python -V`'],
        answer: 0,
        why: '`python hello.py` tells the interpreter to execute that file. `python -V` only prints the version.',
      },
      {
        id: 'd1-command',
        type: 'blanks',
        prompt: 'You made a file called `quest.py`. Fill in the command that runs it.',
        code: '$ %%1%% quest.py',
        slots: [['python', 'python3']],
        why: 'The interpreter, a space, then the file name — that is the whole command.',
      },
      {
        id: 'd1-setup',
        type: 'project',
        prompt: 'Get your own machine to the point where a Python file will run. Do this one for real; everything after today assumes it.',
        checklist: [
          'Installed or found Python 3 and saw its version number',
          'Created one folder for this course, for example code',
          'Saved an empty file called `hello.py` in that folder',
          'Opened a terminal and used `cd` to get into that folder',
        ],
        why: 'A file, a folder, a terminal and an interpreter. That is a working development environment.',
      },
    ],
  },
  {
    day: 2,
    week: 1,
    chapter: 'Chapter 2 · First program',
    title: 'Say hello to print()',
    objective:
      'Write one line, run it, and learn why quotes decide whether Python does math or repeats text.',
    minutes: 15,
    hint: 'The parentheses and the quote marks are both required. Type the line exactly, then run the file again.',
    extra: 'Book exercises: print more than one line of text to the screen.',
    teach: [
      {
        h: 'One line, one output',
        p: '`print()` is a function: the parentheses hold whatever should appear on screen. Text lives inside quotes. There is no semicolon at the end — Python ends a statement at the line break.',
        code: 'print("Hello World!")',
        caption: 'Run the file and the terminal answers with Hello World!',
      },
      {
        h: 'Quotes are the whole difference',
        code: 'print(3 + 2)\nprint("3 + 2")',
        caption:
          'The first prints 5, because Python does the arithmetic. The second prints the characters 3 + 2, because quotes turn code into text.',
      },
      {
        h: 'Run from the folder that holds the file',
        p: 'Python looks in the directory your terminal is currently in. If it says it cannot open the file, you are usually one folder away — use `cd`. Type `clear` to wipe a cluttered screen between runs.',
      },
    ],
    quests: [
      {
        id: 'd2-type',
        type: 'type',
        prompt: 'Write the line that prints `Hello World!` to the screen.',
        accept: ['print("Hello World!")'],
        why: 'print, parentheses, quotes, and no punctuation outside the quotes.',
      },
      {
        id: 'd2-predict',
        type: 'predict',
        code: 'print(4 + 5)',
        prompt: 'What does this one line print?',
        accept: ['9'],
        why: 'No quotes means the addition really runs, so you get 9 rather than the characters 4 + 5.',
      },
      {
        id: 'd2-order',
        type: 'order',
        prompt: 'Put these lines in the order that prints One, then Two, then Three.',
        lines: ['# counting to three', 'print("One")', 'print("Two")', 'print("Three")'],
        why: 'A file runs top to bottom. The comment is ignored, and each print fires in the order it appears.',
      },
    ],
  },
  {
    day: 3,
    week: 1,
    chapter: 'Chapter 2 · Errors and comments',
    title: 'Errors are normal',
    objective:
      'Read a SyntaxError, fix it, comment your code, and learn the one place a # does not start a comment.',
    minutes: 20,
    hint: 'A # inside quote marks is part of the text. It only begins a comment when it sits outside a string.',
    extra: 'Book exercises: create an error on purpose and search that message.',
    teach: [
      {
        h: 'You will break things, daily',
        p: 'Every coder does. The skill is reading the message, not avoiding it.',
        code: 'print "Hello World!"',
        caption:
          "SyntaxError: Missing parentheses in call to 'print'. Modern Python always wants the parentheses.",
      },
      {
        h: 'Read the last line first',
        p: 'A traceback ends with the actual problem and usually a line number. Copy that message into a search engine: most errors are somebody else\'s bad afternoon, already answered on a site called StackOverflow.',
      },
      {
        h: 'Comments explain the why',
        code: '# Say hello to the screen\nprint("Hello World!")  # a comment can trail a line',
        caption:
          "Everything after # is ignored by Python. A longer note can be wrapped in triple quotes: ''' like this '''.",
      },
      {
        h: 'The quote trick',
        code: 'print("Hello World! # not a comment")',
        caption:
          'That # is inside the string, so it prints as text. Comments only exist outside quotes — the book uses this to catch you out.',
      },
    ],
    quests: [
      {
        id: 'd3-choice',
        type: 'choice',
        prompt: 'What does `print("Hello World! # I learned about comments!")` output?',
        options: [
          'Hello World! # I learned about comments!',
          'Hello World!',
          'Hello World! # I learned about comments',
          'A SyntaxError',
        ],
        answer: 0,
        why: 'The # is inside the string, so all of it is text and all of it prints.',
      },
      {
        id: 'd3-debug',
        type: 'debug',
        prompt: 'This file will not run. Pick the line that fixes it.',
        code: 'name = "Ada"\nprint "Hello, " + name',
        options: [
          'print("Hello, " + name)',
          'print("Hello, " name)',
          'print "Hello, " + name)',
          'print(["Hello, " + name])',
        ],
        answer: 0,
        why: 'print is a function: both the opening and closing parenthesis are needed around the value.',
      },
      {
        id: 'd3-blanks',
        type: 'blanks',
        prompt: 'Turn the first line into a comment so Python ignores it.',
        code: '%%1%% print the greeting\nprint("Hi")',
        slots: [['#']],
        why: 'A # at the start of a line comments out the rest of that line.',
      },
    ],
  },
  {
    day: 4,
    week: 1,
    chapter: 'Chapter 3 · Math',
    title: 'Python does math',
    objective:
      'Learn the six arithmetic operators, what a remainder is for, and why quotes turn arithmetic back into text.',
    minutes: 15,
    hint: 'Modulus asks "what is left over after dividing". 35 % 3 → 3 goes in 11 times, leaving 2.',
    extra: 'Book exercises: run every operator once, then guess each answer before you run it.',
    teach: [
      {
        h: 'The six operators',
        p: '`+` add, `-` subtract, `*` multiply, `/` divide, `%` remainder (modulus), `**` power. Leave the quotes off or Python prints the arithmetic as text instead of doing it.',
      },
      {
        h: 'Modulus is the remainder',
        code: 'print(35 % 3)\nprint(35 % 7)',
        caption:
          '3 goes into 35 eleven times with 2 left over. 7 goes in exactly, so the remainder is 0. You will use this for "is it divisible?" checks on Day 21.',
      },
      {
        h: 'Powers and spacing',
        code: 'print(2 ** 4)\nprint(3+2)',
        caption:
          '2 × 2 × 2 × 2 = 16. And print(3+2) is exactly the same as print(3 + 2) — spaces are for human eyes only.',
      },
    ],
    quests: [
      {
        id: 'd4-predict',
        type: 'predict',
        code: 'print(35 % 3)',
        prompt: 'What prints?',
        accept: ['2'],
        why: '35 = 3 × 11 + 2, so the remainder is 2.',
      },
      {
        id: 'd4-choice',
        type: 'choice',
        prompt: 'What does `print("10 / 5")` print?',
        options: ['the text 10 / 5', '2.0', '2', 'an error'],
        answer: 0,
        why: 'The quotes make it a string, so no division happens at all.',
      },
      {
        id: 'd4-blanks',
        type: 'blanks',
        prompt: 'Compute seven times six.',
        code: 'print(%%1%%)',
        slots: [['7 * 6', '7*6']],
        why: 'No quotes, so Python multiplies and prints 42.',
      },
    ],
  },
  {
    day: 5,
    week: 1,
    chapter: 'Chapter 3 · Numbers and f-strings',
    title: 'Integers, floats and f-strings',
    objective:
      'Tell whole numbers from decimals, see why 10 / 5 is 2.0, and start labelling output with f-strings.',
    minutes: 18,
    hint: 'A float anywhere in the sum makes the answer a float. 3.0 - 1 is 2.0, not 2.',
    extra: 'Book exercises: print each operator inside an f-string so the question and answer share a line.',
    teach: [
      {
        h: 'Whole numbers and decimals',
        code: 'print(3 - 1)\nprint(3.0 - 1)',
        caption:
          'Both mean two, but the second is 2.0. Mix a float into the arithmetic and Python answers with a float.',
      },
      {
        h: 'Division always gives a float',
        code: 'print(10 / 5)',
        caption: 'The answer is 2.0, not 2. That is normal in Python 3 and not a bug.',
      },
      {
        h: 'f-strings label the answer',
        code: 'print(f"3 + 2 = {3 + 2}")\nprint(f"10 / 5 = {10 / 5}")',
        caption:
          'The f before the quote lets { } run code inside the text. The book puts it well: a bare 5 on screen tells you nothing, but "3 + 2 = 5" does. You will use this constantly.',
      },
    ],
    quests: [
      {
        id: 'd5-predict-float',
        type: 'predict',
        code: 'print(3.0 - 1)',
        prompt: 'What prints? Type it exactly as Python shows it.',
        accept: ['2.0'],
        why: 'One float in the sum means the result is a float: 2.0.',
      },
      {
        id: 'd5-predict-fstring',
        type: 'predict',
        code: 'print(f"10 / 5 = {10 / 5}")',
        prompt: 'What prints?',
        accept: ['10 / 5 = 2.0'],
        why: 'The braces run 10 / 5, which is 2.0, and drop it into the sentence.',
      },
      {
        id: 'd5-type',
        type: 'type',
        prompt: 'Write one line that prints `7 * 6 = 42` using an f-string so the question appears next to the answer.',
        accept: ['print(f"7 * 6 = {7 * 6}")'],
        why: 'The f-string keeps the arithmetic visible: the braces hold code, the rest is text.',
      },
    ],
  },
  {
    day: 6,
    week: 1,
    chapter: 'Chapter 3 · Variables',
    title: 'Variables are labelled buckets',
    objective:
      'Store text and numbers, do math on variables, glue strings together, and meet your first TypeError on purpose.',
    minutes: 20,
    hint: 'Numbers get no quotes; text does. `"10"` is a string, so `5 + "10"` is an error rather than 15.',
    extra: 'Book exercises: print your name ten times using multiplication, then ask for a name and greet it.',
    teach: [
      {
        h: 'A name for a value',
        p: 'Create a variable by naming it and assigning with `=`. Lowercase, underscores between words, descriptive but short.',
        code: 'my_name = "John Elder"\nmy_age = 38\nprint(my_name)',
        caption:
          'No quotes around 38: that makes it a number you can do math with. Quotes would make it text.',
      },
      {
        h: 'Math works on variables',
        code: 'number_1 = 5\nnumber_2 = 10\nprint(number_1 + number_2)',
        caption:
          'Prints 15. Put quotes around the 10 and Python refuses with TypeError: unsupported operand type(s) for +: \'int\' and \'str\'.',
      },
      {
        h: 'Strings add and multiply',
        code: 'fruit_1 = "apples"\nfruit_2 = "oranges"\nprint(fruit_1 + fruit_2)\nprint(fruit_1 * 3)',
        caption:
          'applesoranges, then applesapplesapples. The + glues two strings with no space added for you; * repeats one.',
      },
    ],
    quests: [
      {
        id: 'd6-predict-concat',
        type: 'predict',
        code: 'fruit_1 = "apples"\nfruit_2 = "oranges"\nprint(fruit_1 + fruit_2)',
        prompt: 'What prints?',
        accept: ['applesoranges'],
        why: 'String + string concatenates. No space is invented for you.',
      },
      {
        id: 'd6-choice-typeerror',
        type: 'choice',
        prompt: '`number_1 = 5`, `number_2 = "10"`, then `print(number_1 + number_2)`. What happens?',
        options: [
          "TypeError: unsupported operand type(s) for +: 'int' and 'str'",
          'It prints 15',
          'It prints 510',
          'It prints 10',
        ],
        answer: 0,
        why: 'Python will not add a number to text. If the text really is a number, convert it with int() first — tomorrow.',
      },
      {
        id: 'd6-type-fstring',
        type: 'type',
        prompt: 'Assume `name = "Ada"` is already defined above. Write one line that prints `Hello, Ada` using that variable.',
        accept: ['print(f"Hello, {name}")', 'print("Hello, " + name)'],
        why: 'Either an f-string or concatenation works. The f-string stays readable as the sentence grows.',
      },
    ],
  },
  {
    day: 7,
    week: 1,
    chapter: 'Chapter 3 · Input and assignment',
    title: 'Boss day: the receipt calculator',
    objective:
      'Ask the user for input, convert text to numbers, shorten your arithmetic with +=, and build a program that does all of it.',
    minutes: 30,
    boss: true,
    hint: 'input() always returns a string. int() for whole numbers, float() for prices with cents.',
    extra: 'Book exercises: ask for first and last name separately, then greet with both.',
    teach: [
      {
        h: 'input() hands you text',
        code: 'name = input("What\'s your name: ")\nprint(f"Hello {name}")',
        caption:
          'The string you pass to input() is the prompt. Whatever the user types becomes the value of the variable — always as a string.',
      },
      {
        h: 'Numbers need int()',
        code: 'num1 = input("Enter a number: ")\nnum2 = input("Enter another: ")\nprint(f"{num1} + {num2} = {int(num1) + int(num2)}")',
        caption:
          'Without int(), typing 1 and 5 prints 15 because + glues strings. With int(), it prints 6.',
      },
      {
        h: 'The lazy operators',
        code: 'number_1 = 14\nnumber_1 += 27\nprint(number_1)',
        caption:
          '+= takes the current value, adds to it, and stores the result back: 41. The same pattern works for -=, *=, /=, %= and **=.',
      },
      {
        h: 'The plan for today',
        p: 'A receipt: ask for the item name, a quantity and a unit price; total = quantity × price; print one labelled line. Ask in a sensible order, convert each number, and keep the f-string readable.',
      },
    ],
    quests: [
      {
        id: 'd7-predict-plus',
        type: 'predict',
        code: 'number_1 = 14\nnumber_1 += 27\nprint(number_1)',
        prompt: 'What prints?',
        accept: ['41'],
        why: '+= keeps 14, adds 27, and stores 41 back into the same variable.',
      },
      {
        id: 'd7-choice-int',
        type: 'choice',
        prompt: 'The user types `41` at `num1 = input("Number: ")`. What does `print(int(num1) + 1)` show?',
        options: ['42', '411', 'an error', '41'],
        answer: 0,
        why: 'int() turns the typed text into a number before the addition happens.',
      },
      {
        id: 'd7-predict-input',
        type: 'predict',
        code: 'num1 = input("A: ")\nnum2 = input("B: ")\nprint(num1 + num2)',
        prompt: 'The user types 1 at the first prompt and 5 at the second. What prints?',
        accept: ['15'],
        why: 'input() gives strings, so + glues them: "1" + "5" is "15".',
      },
      {
        id: 'd7-project',
        type: 'project',
        prompt: 'Build the receipt calculator in your own terminal. Run it for real before you tick the boxes.',
        checklist: [
          'Asked for the item name with input()',
          'Asked for a quantity and converted it with int()',
          'Asked for a unit price and converted it with float()',
          'Printed the total in one readable f-string',
          'Ran it and checked the arithmetic by hand',
        ],
        why: 'This is the whole chapter in one program: input, conversion, math, assignment and an f-string. Week 1 complete.',
      },
    ],
  },
)
