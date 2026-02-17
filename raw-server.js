const http = require("http");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const db = require("./db");
const server = http.createServer((req, res) => {

    if (req.method === "GET" && req.url === "/") {
        res.write("Home Page");
        res.end();
    }

    else if (req.method === "GET" && req.url === "/login") {
        res.write("Login Page");
        res.end();
    }
    else if (req.url.startsWith("/todo")) {

        const parts = req.url.split("/");
        const authHeader = req.headers["authorization"];

        if (!authHeader) {
            res.writeHead(401, { "Content-Type": "application/json" });
            return res.end(JSON.stringify({ message: "Token missing" }));
        }
        const token = authHeader.split(" ")[1];
        try {
            const decoded = jwt.verify(token, "mysecretkey");
            const userId = decoded.userId;
            switch (req.method) {
                case "GET": {

                    const url = new URL(req.url, `http://${req.headers.host}`);

                    const page = parseInt(url.searchParams.get("page")) || 1;
                    const limit = parseInt(url.searchParams.get("limit")) || 5;

                    const offset = (page - 1) * limit;

                    const dataQuery =
                        "SELECT * FROM todos WHERE user_id = ? LIMIT ? OFFSET ?";

                    db.query(dataQuery, [decoded.userId, limit, offset], (err, results) => {

                        if (err) {
                            res.writeHead(500, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({ message: "Database error" }));
                        }

                        const countQuery =
                            "SELECT COUNT(*) AS total FROM todos WHERE user_id = ?";

                        db.query(countQuery, [decoded.userId], (err2, countResult) => {

                            if (err2) {
                                res.writeHead(500, { "Content-Type": "application/json" });
                                return res.end(JSON.stringify({ message: "Database error" }));
                            }

                            const total = countResult[0].total;

                            res.writeHead(200, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({
                                data: results,
                                page: page,
                                limit: limit,
                                total: total
                            }));

                        });

                    });

                    break;
                }

                case "POST": {

                    let body = "";

                    req.on("data", chunk => {
                        body += chunk.toString();
                    });

                    req.on("end", () => {

                        let parsedData;

                        try {
                            parsedData = JSON.parse(body);
                        } catch (err) {
                            res.writeHead(400, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({ message: "Invalid JSON" }));
                        }

                        const { title, description } = parsedData;

                        if (!title || title.trim() === "") {
                            res.writeHead(400, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({ message: "Title is required" }));
                        }

                        const query = "INSERT INTO todos (user_id, title, description) VALUES (?, ?, ?)";

                        db.query(query, [userId, title, description], (err, result) => {

                            if (err) {
                                res.writeHead(500, { "Content-Type": "application/json" });
                                return res.end(JSON.stringify({ message: "Database error" }));
                            }

                            res.writeHead(201, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({
                                message: "Todos created successfully",
                                todoId: result.insertId
                            }));
                        });

                    });

                    break;
                }
                case "PUT": {

                    if (parts.length !== 3) {
                        res.writeHead(400, { "Content-Type": "application/json" });
                        return res.end(JSON.stringify({ message: "Todo ID required" }));
                    }

                    const todoId = parts[2];

                    let body = "";

                    req.on("data", chunk => {
                        body += chunk.toString();
                    });

                    req.on("end", () => {

                        let parsedData;

                        try {
                            parsedData = JSON.parse(body);
                        } catch (err) {
                            res.writeHead(400, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({ message: "Invalid JSON" }));
                        }

                        const { title, description } = parsedData;

                        const query =
                            "UPDATE todos SET title = ?, description = ? WHERE id = ? AND user_id = ?";

                        db.query(query, [title, description, todoId, userId], (err, result) => {

                            if (err) {
                                res.writeHead(500, { "Content-Type": "application/json" });
                                return res.end(JSON.stringify({ message: "Database error" }));
                            }

                            if (result.affectedRows === 0) {
                                res.writeHead(403, { "Content-Type": "application/json" });
                                return res.end(JSON.stringify({ message: "Not allowed or not found" }));
                            }

                            res.writeHead(200, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({ message: "Todos updated successfully" }));
                        });

                    });

                    break;
                }
                case "DELETE": {

                    if (parts.length !== 3) {
                        res.writeHead(400, { "Content-Type": "application/json" });
                        return res.end(JSON.stringify({ message: "Todo ID required" }));
                    }

                    const todoId = parts[2];

                    const query =
                        "DELETE FROM todos WHERE id = ? AND user_id = ?";

                    db.query(query, [todoId, userId], (err, result) => {

                        if (err) {
                            res.writeHead(500, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({ message: "Database error" }));
                        }

                        if (result.affectedRows === 0) {
                            res.writeHead(403, { "Content-Type": "application/json" });
                            return res.end(JSON.stringify({ message: "Not allowed or not found" }));
                        }

                        res.writeHead(200, { "Content-Type": "application/json" });
                        return res.end(JSON.stringify({ message: "Todos deleted successfully" }));
                    });

                    break;
                }

                default:
                    res.writeHead(405, { "Content-Type": "application/json" });
                    return res.end(JSON.stringify({ message: "Method Not Allowed" }));
            }

        } catch (err) {
            res.writeHead(401, { "Content-Type": "application/json" });
            return res.end(JSON.stringify({ message: "Invalid token" }));
        }
    }

    else if (req.method === "POST" && req.url === "/login") {

        let body = "";

        req.on("data", chunk => {
            body += chunk.toString();
        });

        req.on("end", () => {
            let parsedData;
            try {
                parsedData = JSON.parse(body);
            } catch (err) {
                res.writeHead(400, { "Content-Type": "application/json" });

                return res.end(JSON.stringify({ message: "invalid JSON" }));
            }

            const { email, password } = parsedData;


            if (!email || !password) {

                res.writeHead(400, {
                    "Content-Type": "application/json"
                });

                return res.end(JSON.stringify({
                    message: "Email and password are required"
                }));
            }
            const query = "SELECT * FROM users WHERE email = ?";

            db.query(query, [email], async (err, results) => {

                if (err) {
                    res.writeHead(500, { "Content-Type": "application/json" });
                    return res.end(JSON.stringify({ message: "Database error" }));
                }

                if (results.length === 0) {
                    res.writeHead(401, { "Content-Type": "application/json" });
                    return res.end(JSON.stringify({ message: "Invalid credentials" }));
                }

                const user = results[0];

                const match = await bcrypt.compare(password, user.password);

                if (!match) {
                    res.writeHead(401, { "Content-Type": "application/json" });
                    return res.end(JSON.stringify({ message: "Invalid credentials" }));
                }

                const token = jwt.sign(
                    { userId: user.id, email: user.email },
                    "mysecretkey",
                    { expiresIn: "1h" }
                );

                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({
                    message: "Login successful",
                    token: token
                }));

            });

        });
    }
    else if (req.method == "GET" && req.url == "/register") {
        res.write("on register page");
        res.end();
    }
    else if (req.method == "POST" && req.url == "/register") {
        let body = "";
        req.on("data", chunks => {
            body += chunks.toString();
        })
        req.on("end", async () => {
            let parsedData;
            try {
                parsedData = JSON.parse(body);
            } catch (err) {
                res.writeHead(400, { "Content-Type": "application/json" });

                return res.end(JSON.stringify({ message: "Invalid JSON" }));

            }
            const { name, email, password } = parsedData;
            if (!email || !password || !name) {

                res.writeHead(400, {
                    "Content-Type": "application/json"
                });

                return res.end(JSON.stringify({
                    message: "all fields required"
                }));
            }
            const hashedPassword = await bcrypt.hash(password, 10);
            const query = "INSERT INTO users (name, email, password) VALUES (?, ?, ?)";
            db.query(query, [name, email, hashedPassword], async (err, result) => {
                if (err) {

                    if (err.code === "ER_DUP_ENTRY") {
                        res.writeHead(409, { "Content-Type": "application/json" });
                        return res.end(JSON.stringify({
                            message: "Email already registered"
                        }));
                    }

                    console.error(err);
                    res.writeHead(500, { "Content-Type": "application/json" });
                    return res.end(JSON.stringify({
                        message: "Database error"
                    }));
                }

                res.writeHead(201, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ message: "User registered successfully" }));
            });
        });
    }
    else {
        res.write("Route Not Found");
        res.end();
    }

});

server.listen(5001);
