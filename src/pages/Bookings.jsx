import { useEffect,useState } from "react";

export default function Bookings(){

const [bookings,setBookings]=useState([]);

useEffect(()=>{

fetch("https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings")
.then(res=>res.json())
.then(data=>setBookings(data));

},[]);

return(

<div>

<h1>Bookings</h1>

<table width="100%" border="1">

<thead>
<tr>
<th>ID</th>
<th>Members</th>
<th>Duration</th>
<th>Pickup</th>
<th>Email</th>
<th>Mobile</th>
<th>Total</th>
</tr>
</thead>

<tbody>

{bookings.map(b=>(

<tr key={b.bookingId}>
<td>{b.bookingId}</td>
<td>{b.people}</td>
<td>{b.duration}</td>
<td>{b.pickup}</td>
<td>{b.email}</td>
<td>{b.mobile}</td>
<td>₹{b.total}</td>
</tr>

))}

</tbody>

</table>

</div>

)

}