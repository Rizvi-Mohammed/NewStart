# NewStart – Community Resources Website

## 1. Project Description

NewStart is a web application designed to help newcomers and community members find community resources and support services in Toronto.

The application provides information about organizations offering employment assistance, settlement services, language programs, housing support, healthcare, and other community services.

The website is developed using Node.js, Express.js, EJS, and Sequelize. It reads community resource information from Neon PostgreSQL and allows users to search, filter, browse, and view individual resource details.

### Main Features

- Browse all available community resources.
- Answer a 4-step questionnaire (language, need, postal code, age group) to get matching services.
- Filter resources by category.
- Filter resources by language.
- Filter resources by municipality or neighbourhood.
- Sort the resources page by name (A–Z / Z–A) or rating (high to low / low to high).
- View detailed information about individual organizations.
- Log in from any page; the header always shows who is signed in.
- Admins can add, edit, and remove resources.
- Access resource information through REST API endpoints (Postman collection included).
- Display dynamic webpages using EJS templates.

## 2. Team Members

| No. | Team Member     | Student ID   |
| --- | --------------- | ------------ |
| 1   | Lawrence George-Tagoe | 160010187 |
| 2   | Mohammed Abbas Rizvi | 141001255 |


## 3. Technologies Used

| Technology | Purpose                           |
| ---------- | --------------------------------- |
| Node.js    | JavaScript runtime environment    |
| Express.js | Server-side framework and routing |
| Sequelize | PostgreSQL ORM for database models and CRUD |
| EJS        | Dynamic webpage rendering         |
| Helmet     | Security headers (CSP, HSTS, etc.) |
| JavaScript | Application functionality         |
| HTML5      | Website structure                 |
| CSS3       | Website styling                   |
| Neon PostgreSQL | Runtime community resource storage |
| JSON       | Source data for import and preparation   |
| Git        | Version control                   |
| GitHub     | Source code repository            |

## 4. Dataset Source

The application has a JSON source dataset stored locally for migration and preparation. Runtime resource routes use Neon PostgreSQL through Sequelize.

**Dataset file:** `data/resources.json`

**Dataset format:** JSON (JavaScript Object Notation)

**Dataset content:** Community organizations and services available to residents and newcomers.

The dataset contains information such as:

- Organization name
- Service category
- Service description
- Eligibility requirements
- Languages offered
- Search tags
- Location and address
- Contact information
- Operating hours
- Accessibility information
- Source update date

The data comes from the City of Toronto Open Data newcomer services dataset:

`https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/datastore_search?resource_id=7298a558-16f6-4477-ada8-29a1c848aebe&limit=1000`

`scripts/prepare-data.js` downloaded and cleaned this data once and saved it as `data/resources.json`. The running Express app reads resources from PostgreSQL; it does not call the external API or use that JSON file as its runtime resource store. `data/guides.json` provides static guide content.

### Neon PostgreSQL (Part 3)

`scripts/import-to-neon.js` loads `data/resources.json` into a `resources` table in Neon. The `location` and `contact` objects become columns, and `languages`/`tags` become `TEXT[]` columns. Put the connection string in an untracked `.env` file as `DATABASE_URL=...`, then run:

```
npm run import-neon
```

You can run the script more than once safely, because it upserts on `id`.
Importing again overwrites the corresponding database records with values from the JSON file.

## 5. Installation and Setup

### Prerequisites

Before running the application, install:

- Node.js
- npm (Node Package Manager)
- Visual Studio Code (recommended)
- Git (recommended)

### Step 1: Clone the GitHub repository

```
git clone YOUR_GITHUB_REPOSITORY_URL
```

### Step 2: Navigate to the project folder

```
cd NewStart
```

Use the actual name of your project folder if it is different.

### Step 3: Install project dependencies

```
npm install
```

This command installs the dependencies specified in `package.json`, including Express and EJS.

### Step 4: Configure the database

Set `DATABASE_URL` in an untracked `.env` file to your Neon PostgreSQL connection string. Never commit or share the password. If the database has not been populated, run `npm run import-neon` first.

For login, also add `SESSION_SECRET` (any long random string) and `ADMIN_EMAIL` (the email that becomes the admin when it registers). Then create the `users`, `ratings`, and `Sessions` tables once:

```
npm run setup-auth
```

### Login and roles

Searching and browsing never require an account.

- **Normal users** register at `/register`, log in, and rate any service from 1 to 5 stars on its detail page. Each user has one rating per service and can change it. The service's average rating is shown on that page.
- **Admin**: whoever registers with `ADMIN_EMAIL` is the admin. After logging in, the admin is taken to `/admin`, which lists all resources (with Edit and Remove buttons) and has a form to add a resource. Opening a resource from the admin list keeps a "Back to resource manager" link. Admins do not rate services.

The header on every page shows Log in / Register, or "Signed in as <name>" with a Log out button.

Passwords are hashed with bcrypt. Sessions are stored in Postgres with `express-session`, so logins keep working on Vercel.

Helmet adds security headers (Content-Security-Policy, HSTS, X-Content-Type-Options, etc.) to every response. Because the CSP blocks inline scripts, page JavaScript lives in `public/js/` (for example, `admin.js` handles the Remove confirmation).

### Step 5: Start the application

```
npm start
```

The application starts on port 3000 by default.

The terminal should display:

```
NewStart is running at http://localhost:3000
```

### Step 6: Open the website

Open your browser and navigate to:

[http://localhost:3000](http://localhost:3000)

## 6. Application Routes

The application contains two main categories of routes:

1. API routes – return information in JSON format.
2. EJS routes – render dynamic HTML webpages.

### 6.1 API Routes

API routes allow users or external applications to retrieve community resource information.

| HTTP Method | Endpoint             | Description                                    |
| ----------- | -------------------- | ---------------------------------------------- |
| GET         | `/api/resources`     | Retrieves all resources or filtered resources. |
| GET         | `/api/resources/:id` | Retrieves a specific resource using its ID.    |
| GET         | `/api/search`        | Searches resources using a required keyword.   |
| POST        | `/api/resources`     | Creates a resource from a JSON body.            |
| PUT         | `/api/resources/:id` | Updates an existing resource.                  |
| DELETE      | `/api/resources/:id` | Deletes a resource.                            |

The write routes (POST, PUT, DELETE) require an admin login and return `401` otherwise.

#### Postman collection

`postman/NewStart.postman_collection.json` contains every API route plus error cases (404, 400, 401) and an admin login, each with tests. Import it into Postman, set `adminPassword` in the collection variables, and run the whole collection. `baseUrl` defaults to the deployed site; change it to `http://localhost:3000` for local testing. It can also be run from the terminal:

```
npx newman run postman/NewStart.postman_collection.json --env-var "adminPassword=<password>"
```

#### API Route Details

**1. GET /api/resources**

Retrieves all community resources.

Optional query parameters:

| Parameter | Description                              | Example                |
| --------- | ---------------------------------------- | ---------------------- |
| keyword   | Searches resource information            | `?keyword=employment`  |
| category  | Filters by category                      | `?category=Employment` |
| language  | Filters by language                      | `?language=English`    |
| area      | Filters by municipality or neighbourhood | `?area=North York`     |
| sort      | Sorts resources alphabetically           | `?sort=name`           |

Example:

```
http://localhost:3000/api/resources?category=Employment
```

Example response:

```
{
  "count": 1,
  "resources": [
    {
      "id": "resource-1",
      "name": "Toronto District School Board",
      "category": "Employment"
    }
  ]
}
```

**2. GET /api/resources/:id**

Retrieves one resource using its unique resource ID.

Example:

```
http://localhost:3000/api/resources/resource-1
```

If the resource does not exist, the application returns HTTP status `404`.

```
{
  "error": "Resource not found."
}
```

**3. GET /api/search**

Searches community resources using a keyword query parameter.

The keyword parameter is required.

Example:

```
http://localhost:3000/api/search?keyword=employment
```

If the keyword is missing, the application returns HTTP status `400`.

```
{
  "error": "A keyword query parameter is required."
}
```

A successful response contains the search keyword, number of matching resources, and matching resource records.

### 6.2 EJS Routes

EJS routes render dynamic HTML pages using the templates stored in the `views` directory.

| HTTP Method | Endpoint          | EJS Template          | Description                                               |
| ----------- | ----------------- | --------------------- | --------------------------------------------------------- |
| GET         | `/`               | `home.ejs`            | Displays the homepage and total resource count.           |
| GET         | `/resources`      | `resources.ejs`       | Displays all resources and available filters.             |
| GET         | `/resources/:id`  | `resource-detail.ejs` | Displays detailed information about a selected resource. `?from=admin` shows a link back to the admin page. |
| GET         | `/search`         | `search.ejs`          | Displays the 4-step questionnaire.                        |
| POST        | `/search`         | `search.ejs`          | Processes the 4-step finder (language, category, postal code, age group) and displays matching results. |
| GET         | Any unmatched URL | `404.ejs`             | Displays the not-found webpage.                           |
| GET/POST    | `/register`       | `register.ejs`        | Creates an account.                                       |
| GET/POST    | `/login`          | `login.ejs`           | Logs in and starts a session.                             |
| POST        | `/logout`         | –                     | Ends the session.                                         |
| GET         | `/dashboard`      | `dashboard.ejs`       | Logged-in user's account page (login required).           |
| POST        | `/resources/:id/rating` | –               | Saves the user's 1–5 star rating for one service.         |
| GET         | `/admin`          | `admin.ejs`           | Admin page: all resources (`/admin`) and add a resource (`/admin?tab=add`). |
| POST        | `/admin/resources`| –                     | Adds a resource (admin only).                             |
| GET         | `/admin/resources/:id/edit` | `admin.ejs` | Edit form pre-filled with the resource (admin only).      |
| POST        | `/admin/resources/:id` | –                | Saves the edited resource (admin only).                   |
| POST        | `/admin/resources/:id/delete` | –         | Removes a resource (admin only).                          |

#### EJS Route Details

**1. GET /**

Displays the homepage and passes the total number of resources to the EJS template.

**2. GET /resources**

Displays the resource listing page.

Supports the following query parameters:

- `keyword`
- `category`
- `language`
- `area`
- `sort`

Example:

```
http://localhost:3000/resources?category=Employment
```

**3. GET /resources/:id**

Displays detailed information about a selected community resource.

Example:

```
http://localhost:3000/resources/resource-1
```

If the resource is not found, the application displays the 404 page.

**4. GET /search**

Displays the 4-step questionnaire (language, what you need, postal code, age group).

**5. POST /search**

Processes the questionnaire submitted by the user.

The application:

- Checks that the postal code is a valid Toronto postal code (or blank).
- Returns the form with an error message if it is not.
- Filters the resources by the selected answers.
- Displays matching results using the EJS search template.

**6. GET Any Unmatched URL**

Displays a custom 404 error page when a requested webpage does not exist.

For unmatched API routes, the application returns a JSON error response instead.

## 7. JSON Record Structure

The original import dataset is stored in `data/resources.json`. The API returns resources in the same nested shape, reconstructed from PostgreSQL columns.

Each resource is represented as a JSON object.

### Example JSON Record

```
{
  "id": "resource-1",
  "sourceId": 1,
  "name": "Toronto District School Board",
  "category": "Employment",
  "description": "Community Connections Mentorship Program (formerly HOST Program) -- supervised group activities for newcomer children, youth and young adults to help orient them to their new community and establish social and professional networks * assistance from peer and professional mentors, with focus on citizenship and civic engagement or skills and career development",
  "eligibility": "TDSB newcomer students 6-24 years",
  "languages": [
    "English"
  ],
  "tags": [
    "employment",
    "newcomer-support"
  ],
  "location": {
    "address": "3701-3741 Chesswood Dr",
    "municipality": "North York",
    "neighbourhood": "York University Heights, 27",
    "postalCode": "M3J 2P6",
    "latitude": null,
    "longitude": null
  },
  "contact": {
    "phone": "416-395-2027",
    "email": "WCNyouth@tdsb.on.ca",
    "website": "http://communitysvcs.tdsb.on.ca"
  },
  "hours": "Mon-Fri 10 am-6 pm",
  "accessibility": "Wheelchair accessible automatic main entrance ; Barrier-free washroom including door and stall ; Designated parking",
  "sourceUpdated": "2015-02-10T05:00:00"
}
```

### 7.1 Main JSON Fields

| Field         | Data Type         | Description                                         |
| ------------- | ----------------- | --------------------------------------------------- |
| id            | String            | Unique resource identifier.                         |
| sourceId      | Number            | Original dataset record ID.                         |
| name          | String            | Name of the organization.                           |
| category      | String            | Category of the community service.                  |
| description   | String            | Detailed description of the service.                |
| eligibility   | String            | Eligibility requirements for accessing the service. |
| languages     | Array             | Languages supported by the organization.            |
| tags          | Array             | Keywords used to categorize and search resources.   |
| location      | Object            | Contains geographical and address information.      |
| contact       | Object            | Contains organization contact information.          |
| hours         | String            | Organization operating hours.                       |
| accessibility | String            | Accessibility facilities and services.              |
| sourceUpdated | String (DateTime) | Date the original source record was updated.        |

### 7.2 Location Object

The `location` object stores the physical address and geographical details.

| Field         | Data Type      | Description                                     |
| ------------- | -------------- | ----------------------------------------------- |
| address       | String         | Street address of the organization.             |
| municipality  | String         | Municipality where the organization is located. |
| neighbourhood | String         | Neighbourhood or district.                      |
| postalCode    | String         | Canadian postal code.                           |
| latitude      | Number or Null | Geographical latitude.                          |
| longitude     | Number or Null | Geographical longitude.                         |

### 7.3 Contact Object

The `contact` object stores the organization's contact details.

| Field   | Data Type | Description                    |
| ------- | --------- | ------------------------------ |
| phone   | String    | Organization telephone number. |
| email   | String    | Organization email address.    |
| website | String    | Organization website URL.      |

### 7.4 Arrays

Two fields use arrays to store multiple values:

**languages**

Contains the languages supported by the organization.

Example:

```
"languages": [
  "English",
  "French"
]
```

**tags**

Contains keywords associated with the resource.

Example:

```
"tags": [
  "employment",
  "newcomer-support"
]
```

### 7.5 Null Values

The latitude and longitude fields may contain `null` when geographical coordinates are unavailable.

Example:

```
"latitude": null,
"longitude": null
```

This means that coordinates have not been provided for that resource.

## 8. Search and Filtering Functionality

The application uses the `filterResources()` function to filter community resources.

Users can search and filter resources using:

- **Keyword:** Searches the organization name, category, description, eligibility, municipality, neighbourhood, and languages.
- **Category:** Finds resources belonging to a selected category.
- **Language:** Finds organizations offering a selected language.
- **Area:** Filters resources by municipality or neighbourhood.
- **Sorting:** The API arranges results alphabetically when `sort=name` is set. The `/resources` page also accepts `sort=name-asc`, `name-desc`, `rating-desc`, or `rating-asc` (unrated services are listed last when sorting by highest rating).

`services/resource-search.js` builds category, language, and municipality options from the database-backed results and static guides. Filtering currently happens in application memory after reading the records.

## 9. Error Handling

The application includes error handling for different situations.

| Situation                      | HTTP Status               | Response                             |
| ------------------------------ | ------------------------- | ------------------------------------ |
| Resource not found through API | 404                       | JSON error message                   |
| Missing keyword in API search  | 400                       | JSON error message                   |
| Invalid postal code in finder  | 400                       | Form re-shown with a message         |
| Missing name/category (create/edit) | 400                  | JSON error or form message           |
| Admin route without login      | 401 (API) / redirect      | JSON error or redirect to `/login`   |
| Invalid API endpoint           | 404                       | API route not found                  |
| Invalid webpage URL            | 404                       | Custom 404 EJS page                  |
| Database connection failure    | Application startup error | Error message describing the problem |

## 10. Project Folder Structure

The project structure is:

```
NewStart/
│
├── server.js
├── app.js
├── package.json
├── package-lock.json
├── ReadMe.md
├── index.html            (original Part 1 static prototype)
│
├── config/
│   └── database.js       (Sequelize connection)
├── models/
│   └── resource.js       (Sequelize model and response mapping)
├── routes/
│   ├── api.js            (JSON API and CRUD routes)
│   └── pages.js          (EJS page and search routes)
├── services/
│   ├── resources.js      (database reads and input mapping)
│   └── resource-search.js (filters, guides, and postal areas)
│
├── data/
│   ├── resources.json
│   └── guides.json
│
├── scripts/
│   ├── prepare-data.js
│   ├── validate-data.js
│   └── import-to-neon.js
│
├── tests/
│   └── app.test.js       (route tests with a mocked database)
│
├── postman/
│   └── NewStart.postman_collection.json
│
├── views/
│   ├── home.ejs
│   ├── resources.ejs
│   ├── resource-detail.ejs
│   ├── search.ejs
│   ├── 404.ejs
│   └── partials/
│       ├── guide.ejs
│       └── topbar.ejs    (header with login status)
│
├── public/
│   └── css/
│       └── style.css
│
└── js/
    └── script.js         (original Part 1 prototype script)
```

Static files are served from `public/`, which works both locally and on Vercel.

## 11. Dependencies

Install the dependencies listed in `package.json` with `npm install`. Express handles routing, EJS renders pages, Sequelize and pg connect to PostgreSQL, and dotenv loads local configuration.

Run `npm test` for route tests. These use an in-memory model stub and do not write to Neon.

## 12. Deployment (Vercel)

The app is deployed with Vercel's GitHub integration at **https://newstart-nine.vercel.app/**:

- Every push or merge to `main` deploys to production automatically.
- Every other branch and pull request gets its own preview URL.

Vercel runs `server.js` as a single function and serves files in `public/` from its CDN. `vercel.json` sets the framework to Express so Vercel builds the server instead of treating the project as a static HTML site.

Set `DATABASE_URL`, `SESSION_SECRET`, and `ADMIN_EMAIL` under Project Settings → Environment Variables. Vercel only applies environment variables to deployments built after they are saved, so redeploy after changing them.

## 13. Conclusion

NewStart provides a centralized platform for discovering community resources and support services.

By combining Node.js, Express.js, EJS, Sequelize, and PostgreSQL, the application provides both a user-friendly website and REST API endpoints for accessing community resource information.

The application supports searching, filtering, and viewing community organizations to help users identify services that meet their needs.
