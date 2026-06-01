import { useEffect, useState } from "react";

export default function Users() {
  const [users, setUsers] = useState([]);

 useEffect(() => {
  fetch("https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings")
    .then((res) => res.json())
    .then((data) => {
      console.log("DATA:", data);

      const uniqueUsers = {};

      data.forEach((b) => {
        const email = b.email?.S || b.email;
        const mobile = b.mobile?.S || b.mobile;

        if (!email) return;

        if (!uniqueUsers[email]) {
          uniqueUsers[email] = { email, mobile };
        }
      });

      setUsers(Object.values(uniqueUsers));
    })
    .catch((err) => console.error(err));
}, []);
  return (
    <div>
      <h1>Users</h1>

      {users.length === 0 && <p>No users found</p>}

      <table width="100%" border="1">
        <thead>
          <tr>
            <th>Email</th>
            <th>Mobile</th>
          </tr>
        </thead>

        <tbody>
          {users.map((u, i) => (
            <tr key={i}>
              <td>{u.email}</td>
              <td>{u.mobile}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}