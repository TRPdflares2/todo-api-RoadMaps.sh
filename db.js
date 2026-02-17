const mysql = require("mysql2");
const connection = mysql.createConnection({
    host : "localhost",
    user : "root",
    password : "admin",
    database : "todo_api"
});
connection.connect((err) => {
    if(err)
    {
        console.error("database connection failed", err);
        return;
    }
    console.log("database connected");
});
module.exports = connection;
