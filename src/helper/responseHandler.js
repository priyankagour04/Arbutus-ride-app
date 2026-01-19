
require("dotenv").config();

let successResponse = (
  req,
  res,
  data,
  message = "success",
  code = 200
) =>
 {
  console.log(data,"final response data to server api ")
  res.setHeader('Content-Type', 'application/json; charset=utf-8'),
  res.send(
    encrypt({
      code,
      data,
      message,
      success: true,
    })
  );
 }
let errorResponse = (
  req,
  res,
  message = "Something went wrong",
  code = 500,
  error = {}
) =>
{
  res.setHeader('Content-Type', 'application/json; charset=utf-8'),
  res.status(code).json(
    encrypt({
      code,
      message,
      error,
      data: null,
      success: false,
    })
  );
}

const encrypt = (data) => {
    return data;
};



module.exports = {
  successResponse,errorResponse, encrypt
};