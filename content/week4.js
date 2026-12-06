/* CodeQuest — Week 4 and the capstone (Days 22–30). */
globalThis.COURSE = globalThis.COURSE || []

globalThis.COURSE.push(
  {
    day: 22,
    week: 4,
    chapter: 'Chapter 7 · Functions',
    title: 'Name a block of code',
    objective:
      'Define a function, call it, and understand why nothing inside one runs until you do.',
    minutes: 18,
    hint: '`def` plus a name plus parentheses plus a colon. The body is indented, and the call is the same name with parentheses at column zero.',
    extra: 'Book exercises: write a function that prints a welcome message, then call it three times.',
    teach: [
      {
        h: 'Define, then call',
        code: 'def greet():\n    print("Hello from a function!")\n\ngreet()',
        caption:
          'def names the function, the colon opens the body, and the indented line is what it does. Nothing happens until the call — greet() with nothing in the parentheses.',
      },
      {
        h: 'Python reads top to bottom',
        p: 'A function must exist before the line that calls it runs. That is why the book puts every function above the code that uses them: Python walks over the definitions first, then reaches the call and finds a name it knows.',
      },
      {
        h: 'Why bother',
        p: 'One place to change and one name to remember. The flashcard game at the end of this course would be 140 lines of repetition without functions — with them, it is four short blocks and a menu.',
      },
    ],
    quests: [
      {
        id: 'd22-choice',
        type: 'choice',
        prompt: 'You define `greet()` but never call it. What does the program print?',
        options: ['nothing', 'Hello from a function!', 'an error', 'the word def'],
        answer: 0,
        why: 'A definition only stores the code. The body runs when the function is called.',
      },
      {
        id: 'd22-order',
        type: 'order',
        prompt: 'Put the definition and the call in a working order.',
        lines: ['def greet():', '    print("Hello!")', 'greet()'],
        why: 'Definition first (indented body included), then the call. The blank line between them is optional and purely cosmetic.',
      },
      {
        id: 'd22-type',
        type: 'type',
        prompt: 'Write the line that defines a function called `shout` that takes no parameters.',
        accept: ['def shout():'],
        why: 'Empty parentheses mean no parameters; the colon opens the body that follows.',
      },
    ],
  },
  {
    day: 23,
    week: 4,
    chapter: 'Chapter 7 · Arguments',
    title: 'Hand values to a function',
    objective:
      'Add parameters, pass more than one argument, and see how order decides which value lands where.',
    minutes: 18,
    hint: 'The parameter goes inside the def parentheses; the argument goes inside the call parentheses.',
    extra: 'Book exercises: write a function that takes a first and last name and prints a welcome line.',
    teach: [
      {
        h: 'Parameters and arguments',
        code: 'def greet(name):\n    print(f"Hello, {name}!")\n\ngreet("Ada")\ngreet("Grace")',
        caption:
          'name is a parameter — a placeholder. "Ada" is an argument — the real value. One function, two different runs.',
      },
      {
        h: 'More than one',
        code: 'def add(a, b):\n    print(a + b)\n\nadd(3, 4)',
        caption: 'Arguments land in order: a is 3 and b is 4. Order matters as soon as the operations are not symmetric.',
      },
      {
        h: 'Now FizzBuzz is reusable',
        p: 'Wrap the FizzBuzz logic in a function that takes a number of parameters, then call it inside a loop. Same conditions as Day 21, one line per use — this is the moment functions start paying for themselves.',
      },
    ],
    quests: [
      {
        id: 'd23-predict',
        type: 'predict',
        code: 'def add(a, b):\n    print(a + b)\n\nadd(10, 5)',
        prompt: 'What prints?',
        accept: ['15'],
        why: 'a takes 10 and b takes 5, then the body adds them.',
      },
      {
        id: 'd23-blanks',
        type: 'blanks',
        prompt: 'Finish the call so the program prints 14.',
        code: 'def double(number):\n    print(number * 2)\n\ndouble(%%1%%)',
        slots: [['7']],
        why: 'The function doubles whatever it receives, so 7 becomes 14.',
      },
      {
        id: 'd23-type',
        type: 'type',
        prompt: 'Define a function called `welcome` that takes one parameter named `name`.',
        accept: ['def welcome(name):'],
        why: 'The parameter sits in the parentheses, the colon opens the indented body.',
      },
    ],
  },
  {
    day: 24,
    week: 4,
    chapter: 'Chapter 7 · Returning values',
    title: 'Return True or False',
    objective:
      'Learn the difference between printing an answer and returning one, then turn FizzBuzz into a function.',
    minutes: 20,
    hint: '`return` ends the function and hands the value back to whoever called it. `print` only shows text on screen.',
    extra: 'Book exercises: rewrite the fizz_buzz function to prompt for a number and print the result.',
    teach: [
      {
        h: 'return hands a value back',
        code: 'def is_teen(age):\n    if age >= 13 and age <= 19:\n        return True\n    else:\n        return False\n\nprint(is_teen(15))',
        caption: 'The function decides, the caller prints. Keeping those two jobs apart is what makes functions reusable.',
      },
      {
        h: 'return stops everything',
        p: 'Once a return runs, the function is over — any line after it never executes. That is why the branches here each return instead of falling through to a shared line.',
      },
      {
        h: 'FizzBuzz as a question, not a print',
        code: 'def fizz_buzz(number):\n    if number % 3 == 0 and number % 5 == 0:\n        return "FizzBuzz"\n    elif number % 3 == 0:\n        return "Fizz"\n    elif number % 5 == 0:\n        return "Buzz"\n    else:\n        return number',
        caption:
          'Same chain as the boss day, with return in place of print. Now the caller can print it, store it in a list, or count the Fizzes.',
      },
    ],
    quests: [
      {
        id: 'd24-predict',
        type: 'predict',
        code: 'def is_teen(age):\n    if age >= 13 and age <= 19:\n        return True\n    else:\n        return False\n\nprint(is_teen(15))',
        prompt: 'What prints?',
        accept: ['True'],
        why: '15 is inside the range, so the function returns True and print shows it.',
      },
      {
        id: 'd24-choice',
        type: 'choice',
        prompt: 'What is the difference between `print(x)` and `return x` inside a function?',
        options: [
          'print shows the value; return hands it back to the caller',
          'they do exactly the same thing',
          'return shows the value; print hands it back',
          'print can only be used outside functions',
        ],
        answer: 0,
        why: 'A returned value can be stored, compared or printed by the caller. A printed value is gone.',
      },
      {
        id: 'd24-type',
        type: 'type',
        prompt: 'Write the line inside a function that immediately returns False.',
        accept: ['return False'],
        why: 'Capital F, no quotes, no parentheses. True and False are Python values.',
      },
    ],
  },
  {
    day: 25,
    week: 4,
    chapter: 'Chapter 7 · Default arguments',
    title: 'Defaults that fill the gaps',
    objective:
      'Give parameters fallback values so a call can be short without losing the option to be specific.',
    minutes: 16,
    hint: '`def namer(first="John", last="Elder"):` — defaults go in the definition, not the call.',
    extra: 'Book exercises: build a function with seven parameters and call it a few different ways.',
    teach: [
      {
        h: 'Defaults live in the definition',
        code: 'def namer(first="John", last="Elder"):\n    print(f"First Name: {first}")\n    print(f"Last Name: {last}")\n\nnamer()',
        caption: 'Called with nothing, the function falls back on both defaults: John Elder.',
      },
      {
        h: 'Override one at a time',
        code: 'namer("Adam")',
        caption: 'First Name: Adam, Last Name: Elder. Arguments fill from the left; anything missing keeps its default.',
      },
      {
        h: 'When defaults earn their keep',
        p: 'Use them when a value is usually the same and only occasionally different — a greeting, a width, a filename. They keep call sites short without hiding the option.',
      },
    ],
    quests: [
      {
        id: 'd25-choice',
        type: 'choice',
        prompt: 'With `def namer(first="John", last="Elder")`, what does `namer()` print for the last name?',
        options: ['Elder', 'John', 'nothing', 'an error'],
        answer: 0,
        why: 'No arguments were passed, so both defaults apply.',
      },
      {
        id: 'd25-predict',
        type: 'predict',
        code: 'def namer(first="John", last="Elder"):\n    return first\n\nprint(namer("Adam"))',
        prompt: 'What prints?',
        accept: ['Adam'],
        why: 'The first argument replaces the first default; the last name keeps its default.',
      },
      {
        id: 'd25-blanks',
        type: 'blanks',
        prompt: 'Give the second parameter its default of "Elder".',
        code: 'def namer(first="John", %%1%%="Elder"):\n    print(first, last)',
        slots: [['last']],
        why: 'The parameter name comes before the equals sign; the default value after it.',
      },
    ],
  },
  {
    day: 26,
    week: 4,
    chapter: 'Chapter 8 · Dictionaries',
    title: 'Look things up by name',
    objective:
      'Build a dictionary, read a value by its key, add a pair and delete one with pop.',
    minutes: 20,
    hint: 'Square brackets with the key inside: `favorite_pizza["John"]`. Add by assigning to a key that does not exist yet.',
    extra: 'Book exercises: make a dictionary of five friends and their phone numbers.',
    teach: [
      {
        h: 'Keys and values',
        code: 'favorite_pizza = {\n    "John": "Pepperoni",\n    "Tim": "Mushroom"\n}\nprint(favorite_pizza["John"])',
        caption:
          'Curly braces, key: value pairs, commas between. Ask with the key in square brackets and the value comes back — no index numbers required.',
      },
      {
        h: 'Add and remove',
        code: 'favorite_pizza["Bob"] = "Tuna"\nfavorite_pizza.pop("Tim")\nprint(favorite_pizza)',
        caption:
          'Assigning to a new key adds the pair; pop(key) deletes one. (Tuna on a pizza is the book\'s joke, not a recommendation.)',
      },
      {
        h: 'Keys do not have to be strings',
        p: 'Numbers, booleans and variables all work as keys. The book builds a dictionary keyed 1 to 5 just to show that a list is only sometimes the right shape for ordered data.',
      },
    ],
    quests: [
      {
        id: 'd26-predict',
        type: 'predict',
        code: 'favorite_pizza = {\n    "John": "Pepperoni",\n    "Tim": "Mushroom"\n}\nprint(favorite_pizza["John"])',
        prompt: 'What prints?',
        accept: ['Pepperoni'],
        why: 'The key "John" maps to the value "Pepperoni".',
      },
      {
        id: 'd26-predict-add',
        type: 'predict',
        code: 'favorite_pizza = {"John": "Pepperoni"}\nfavorite_pizza["Bob"] = "Tuna"\nprint(favorite_pizza["Bob"])',
        prompt: 'What prints?',
        accept: ['Tuna'],
        why: 'Assigning to a new key creates the pair, and the lookup finds it.',
      },
      {
        id: 'd26-blanks',
        type: 'blanks',
        prompt: 'Delete Tim from the dictionary.',
        code: 'favorite_pizza.%%1%%("Tim")',
        slots: [['pop']],
        why: 'pop takes the key and removes the pair. The book uses it for exactly this.',
      },
    ],
  },
  {
    day: 27,
    week: 4,
    chapter: 'Chapter 8 · Keys, values, items',
    title: 'Walk a dictionary',
    objective:
      'List the keys, list the values, loop over both together, and know when a list beats a dictionary.',
    minutes: 20,
    hint: '`items()` gives you two variables per pass: `for name, pizza in favorite_pizza.items():`',
    extra: 'Book exercises: print each friend\'s phone number in one sentence using a loop.',
    teach: [
      {
        h: 'Ask for one half',
        code: 'print(favorite_pizza.keys())\nprint(favorite_pizza.values())',
        caption:
          "dict_keys(['John', 'Tim', 'Mary']) and the matching values. Both can be looped over with a plain for loop.",
      },
      {
        h: 'Both at once',
        code: 'for name, pizza in favorite_pizza.items():\n    print(f"{name} likes {pizza}")',
        caption: 'items() hands over a key and a value each pass. One readable line per person, no index arithmetic.',
      },
      {
        h: 'List or dictionary?',
        p: 'The book\'s rule: reach for a list when position is the point; reach for a dictionary when a name — or a number that means something — is the point. Names to phone numbers is a dictionary. A shopping list is a list.',
      },
    ],
    quests: [
      {
        id: 'd27-predict',
        type: 'predict',
        code: 'favorite_pizza = {"John": "Pepperoni"}\nfor name, pizza in favorite_pizza.items():\n    print(f"{name} likes {pizza}")',
        prompt: 'What prints?',
        accept: ['John likes Pepperoni'],
        why: 'One pair, one pass, one line — key first, value second.',
      },
      {
        id: 'd27-choice',
        type: 'choice',
        prompt: 'Which structure fits "look up a phone number by a friend\'s name"?',
        options: ['a dictionary', 'a list', 'a string', 'a loop'],
        answer: 0,
        why: 'You are reaching for a value by a meaningful key, which is exactly what a dictionary is for.',
      },
      {
        id: 'd27-type',
        type: 'type',
        prompt: 'Write the loop line that walks `favorite_pizza` giving you `name` and `pizza` on each pass.',
        accept: ['for name, pizza in favorite_pizza.items():'],
        why: 'Two names before `in`, items() after it, colon at the end.',
      },
    ],
  },
  {
    day: 28,
    week: 4,
    chapter: 'Chapter 8 · Exercises',
    title: 'Boss day: the phone book',
    objective:
      'Build a dictionary of names to numbers, look one up from input, then add, delete and print everyone.',
    minutes: 30,
    boss: true,
    hint: 'Check membership before lookup: `if name in phone_book:` — asking for a missing key raises KeyError.',
    extra: 'Book exercises: do all four Chapter 8 exercises from scratch before you tick the boxes.',
    teach: [
      {
        h: 'The exercise, as a program',
        p: 'Chapter 8 asks for five friends and their numbers, a lookup by name, the ability to add and delete, and a loop that prints everyone. That is one small program — build it in four runs, one feature per run.',
      },
      {
        h: 'Lookup with a guard',
        code: 'phone_book = {\n    "John": "555-0101",\n    "Tim": "555-0102"\n}\n\nname = input("Name: ")\nif name in phone_book:\n    print(f"{name}: {phone_book[name]}")\nelse:\n    print(f"No number for {name}")',
        caption: '`in` asks whether a key exists, which is how you avoid the KeyError that a missing name would otherwise cause.',
      },
      {
        h: 'Add, delete, print',
        code: 'phone_book["Ada"] = "555-0199"\nphone_book.pop("Tim")\n\nfor name, number in phone_book.items():\n    print(f"{name}: {number}")',
        caption: 'Assign to add, pop to delete, items() to print the lot. Three features, three lines of thinking.',
      },
    ],
    quests: [
      {
        id: 'd28-predict',
        type: 'predict',
        code: 'phone_book = {"John": "555-0101", "Tim": "555-0102"}\nname = "John"\nif name in phone_book:\n    print(f"{name}: {phone_book[name]}")',
        prompt: 'What prints?',
        accept: ['John: 555-0101'],
        why: 'The guard passes, and the f-string fills in the key and its value.',
      },
      {
        id: 'd28-debug',
        type: 'debug',
        prompt: 'This lookup has a syntax error. Pick the line that fixes it.',
        code: 'name = input("Name: ")\nif name in phone_book\n    print(phone_book[name])',
        options: [
          'if name in phone_book:',
          'if name in phone_book = True:',
          'if phone_book in name:',
          'if in phone_book(name):',
        ],
        answer: 0,
        why: 'The colon after the condition is required, and the membership test is written `name in phone_book`.',
      },
      {
        id: 'd28-type',
        type: 'type',
        prompt: 'Add Ada with the number `555-0199` to `phone_book`.',
        accept: ['phone_book["Ada"] = "555-0199"'],
        why: 'Assigning to a key that does not exist yet creates it.',
      },
      {
        id: 'd28-project',
        type: 'project',
        prompt: 'Build the phone book in your own editor: lookup, add, delete, print everyone.',
        checklist: [
          'Made a dictionary of at least five friends and numbers',
          'Asked for a name and printed the matching number',
          'Handled a name that is not in the book without crashing',
          'Added one new name and printed the updated book',
          'Deleted one name with pop() and printed the book again',
          'Printed every pair with a loop over items()',
        ],
        why: 'Four weeks of Python: input, conditionals, dictionaries and loops, in one program you actually ran.',
      },
    ],
  },
  {
    day: 29,
    week: 4,
    chapter: 'Chapter 9 · Random and planning',
    title: 'Random numbers, and a plan',
    objective:
      'Import random, draw whole numbers with randint, and map the flashcard game before writing a line of it.',
    minutes: 20,
    hint: '`randint(1, 10)` includes both ends. `random.random()` gives a decimal between 0 and 1, which is rarely what you want.',
    extra: 'Book exercises: print ten random numbers from 1 to 6 (a dice roll) with a loop.',
    teach: [
      {
        h: 'The random module',
        code: 'import random\nprint(random.random())\nprint(random.randint(1, 10))',
        caption:
          'random.random() gives something like 0.6768 — a decimal between 0 and 1. randint(1, 10) gives a whole number from 1 to 10, including 1 and 10.',
      },
      {
        h: 'Map the game before coding it',
        p: 'The book\'s plan: pick addition, subtraction, multiplication or division; draw two random numbers; ask for the answer; say whether it was right; offer another card, a restart, or a quit. Four functions and one menu. Writing that plan down is the difference between a finished game and a folder of half-files.',
      },
      {
        h: 'The menu function first',
        code: 'def start_game():\n    pick = input("Choose (add|subtract|multiply|divide): ")\n    pick = pick.lower()\n    if pick == "add":\n        print("Addition it is")\n    elif pick == "subtract":\n        print("Subtraction it is")\n    else:\n        print(f"Sorry, I do not recognise {pick}")\n\nstart_game()',
        caption:
          'The book prints a placeholder in each branch, then replaces the placeholder with a function call as each function gets written. Build it in that order and it never becomes intimidating.',
      },
    ],
    quests: [
      {
        id: 'd29-choice',
        type: 'choice',
        prompt: 'Which values can `random.randint(1, 10)` return?',
        options: ['1 through 10, including both ends', '0 through 10', '1 through 9', 'any decimal between 1 and 10'],
        answer: 0,
        why: 'randint is inclusive at both ends. That is why the book can write randint(1, 10) for a dice-like draw.',
      },
      {
        id: 'd29-type',
        type: 'type',
        prompt: 'Import the random module at the top of a program.',
        accept: ['import random'],
        why: 'No quotes, no parentheses. The module name comes after import.',
      },
      {
        id: 'd29-predict',
        type: 'predict',
        code: 'import random\nprint(random.randint(1, 1))',
        prompt: 'What is printed when both ends of the range are 1?',
        accept: ['1'],
        why: 'The range contains exactly one whole number, and randint includes both ends — so 1, every time.',
      },
    ],
  },
  {
    day: 30,
    week: 4,
    chapter: 'Chapter 9 · The flashcard game',
    title: 'Boss day: build the math flashcard game',
    objective:
      'Turn four repeated functions into one, guard the division, and finish the book\'s capstone project — then claim the certificate.',
    minutes: 40,
    boss: true,
    hint: 'Division is the odd one out: make the second card `randint(1, 10)` so the game never divides by zero.',
    extra: 'Book exercises: keep score, add fractions, stop negative subtraction answers, and rewrite the whole game with less code.',
    teach: [
      {
        h: 'One card, start to finish',
        code: 'def add_flashcards():\n    card_one = random.randint(0, 10)\n    card_two = random.randint(0, 10)\n    answer = int(input(f"{card_one} + {card_two}: "))\n    if answer == card_one + card_two:\n        print("Correct!")\n    else:\n        print(f"Wrong! The answer is {card_one + card_two}")',
        caption:
          'Draw, ask, convert with int(), compare, respond. Subtract, multiply and divide are the same block with one operator changed — which is exactly why it should become one function.',
      },
      {
        h: 'The zero guard',
        p: 'For division the book changes the second draw to `randint(1, 10)`. Dividing by zero raises ZeroDivisionError and kills the program, and a one-character fix in the range prevents it. Small guards like this are what "handles real users" means.',
      },
      {
        h: 'Four functions become one',
        code: 'def flashcard(operator):\n    card_one = random.randint(0, 10)\n    card_two = random.randint(1, 10)\n\n    if operator == "add":\n        correct = card_one + card_two\n    elif operator == "subtract":\n        correct = card_one - card_two\n    elif operator == "multiply":\n        correct = card_one * card_two\n    else:\n        correct = card_one / card_two\n\n    answer = float(input(f"{card_one} {operator} {card_two}: "))\n    print("Correct!" if answer == correct else f"Wrong! {correct}")',
        caption:
          'The operator arrives as an argument, so the caller chooses the game. This is the book\'s own simplification exercise, and it is the moment functions stop looking like ceremony.',
      },
      {
        h: 'What comes next',
        p: 'Flask or Django if you want the web, and the Chapter 9 exercises if you want to stay sharp. The game is yours now: keep score, add fractions, stop answer-key negatives, add a timer. Finishing a course is the start of the practice, not the end of it.',
      },
    ],
    quests: [
      {
        id: 'd30-predict',
        type: 'predict',
        code: 'card_one = 3\ncard_two = 4\nanswer = int(input(f"{card_one} + {card_two}: "))\nif answer == card_one + card_two:\n    print("Correct!")\nelse:\n    print(f"Wrong! The answer is {card_one + card_two}")',
        prompt: 'The player types 7. What prints?',
        accept: ['Correct!'],
        why: '3 + 4 is 7, the typed answer converts to 7, so the comparison is true.',
      },
      {
        id: 'd30-debug',
        type: 'debug',
        prompt: 'This flashcard crashes whenever the second card is 0. Pick the line that fixes it.',
        code: 'card_one = random.randint(0, 10)\ncard_two = random.randint(0, 10)\ncorrect = card_one / card_two',
        options: [
          'card_two = random.randint(1, 10)',
          'correct = card_two / card_one',
          'correct = card_one // card_two',
          'print(card_two) before dividing',
        ],
        answer: 0,
        why: 'Excluding 0 from the divisor range removes the possibility entirely — the book\'s fix.',
      },
      {
        id: 'd30-type',
        type: 'type',
        prompt: 'Write the line that draws a whole number from 1 to 10 into `card_two`.',
        accept: ['card_two = random.randint(1, 10)'],
        why: 'randint from 1 keeps zero out of the divisor slot.',
      },
      {
        id: 'd30-project',
        type: 'project',
        prompt: 'Finish the game in your own terminal: menu, four operations, another-card loop. Run it until you can play three rounds without a traceback.',
        checklist: [
          'start_game() asks add / subtract / multiply / divide and lowercases the answer',
          'An unknown choice is handled without crashing',
          'Each operation draws two random numbers and asks the question',
          'A wrong answer shows the correct total',
          'Division never draws a 0 as the second card',
          'You played three rounds and quit cleanly',
          'You simplified the four functions into one that takes the operator (or tried, and can explain your version)',
        ],
        why: 'You just wrote the book\'s capstone program: input, conditionals, loops, functions, random numbers and error handling in one place. Certificate earned.',
      },
    ],
  },
)
