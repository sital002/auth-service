import type { Request, Response } from "express";
import z, { uuid } from "zod";
import bcrypt from "bcrypt";

import User from "../db/schema/user";
import { generateToken, verifyToken } from "../utils/jwt";
import { resolveSoa } from "dns";

const nameSchema = z
  .string()
  .min(2, { message: "Name must be at least 2 characters long" })
  .max(64, { message: "Name must be at most 64 characters long" })
  .regex(/^[a-zA-Z\s'-]+$/, {
    message: "Name can only contain letters, spaces, apostrophes, and hyphens",
  });

const signUpSchema = z.object({
  name: nameSchema,
  email: z
    .email("Invalid email")
    .max(64, "Email must be at max 64 characters long"),
  password: z
    .string()
    .min(8, "Password must be 8 characters long")
    .max(64, "Password must be at most 64 characters long"),
});

const salt = bcrypt.genSaltSync(10);

export async function signUp(req: Request, res: Response) {
  try {
    const result = signUpSchema.safeParse(req.body);
    if (!result.success) return res.status(400).json(result.error);
    const userExists = await User.findOne({ email: result.data.email }).lean();
    if (userExists) return res.status(400).send("User already exists");
    const hashedPassword = bcrypt.hashSync(result.data.password, salt);
    const verificationToken = crypto.randomUUID();
    const user = await User.create({
      name: result.data.name,
      verificationToken: verificationToken,
      email: result.data.email,
      password: hashedPassword,
    });

    return res.status(201).send({
      access_token: generateToken({
        email: user.email,
        id: user._id.toString(),
      }),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).send("Internal server error");
  }
}

async function checkAuthentication(token: string) {
  const payload = verifyToken(token);
  if (!payload) return false;
  return payload;
}

const loginSchema = z.object({
  email: z
    .email("Invalid email")
    .max(64, "Email must be at max 64 characters long"),
  password: z
    .string()
    .min(8, "Password must be 8 characters long")
    .max(64, "Password must be at most 64 characters long"),
});

export async function signIn(req: Request, res: Response) {
  try {
    const result = loginSchema.safeParse(req.body);
    if (!result.success) return res.status(400).send(result.error);
    const { email, password } = result.data;

    const userExists = await User.findOne({ email: email }).lean();
    if (!userExists) return res.status(404).send("User not found");
    const validPassword = bcrypt.compareSync(password, userExists.password);
    if (!validPassword)
      return res.status(400).send("Invalid email or password");

    const accessToken = generateToken({
      email: userExists.email,
      id: userExists._id.toString(),
    });
    return res.status(200).json({
      access_token: accessToken,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).send("Internal server error");
  }
}

export async function me(req: Request, res: Response) {
  try {
    const token = req.headers["x-access-token"];
    if (!token)
      return res
        .status(400)
        .send("x-access-token is missing in the http header");
    if (typeof token !== "string")
      return res.status(400).send("x-access-token must be a string");

    const payload = await checkAuthentication(token);
    if (!payload) return res.status(400).send("User not loggedin");
    const user = await User.findById(payload.id).select("-password");
    return res.status(200).send(user);
  } catch (err) {
    console.error(err);
    return res.status(500).send("Internal server error");
  }
  //   const user = User.findById(req.user.id);
}

export async function verifyEmail(req: Request, res: Response) {
  try {
    const token = req.query["token"];
    if (!token) return res.status(400).send("Token is missing");
    const accessToken = req.headers["x-access-token"];
    if (!accessToken)
      return res
        .status(400)
        .send("x-access-token is missing in the http header");
    if (typeof accessToken !== "string")
      return res.status(400).send("x-access-token must be a string");
    const payload = verifyToken(accessToken);
    if (!payload) return res.status(400).send("Invalid Access token");
    const user = await User.findById(payload.id);
    if (!user) return res.status(404).send("User not found");
    if (user.isVerified) return res.status(400).send("Email already verified");
    if (user.verificationToken !== token)
      return res.status(400).send("Invalid verification token");
    user.isVerified = true;
    user.verificationToken = "";
    await user.save();
    return res.status(200).send("Email verified successfully");
  } catch (err) {
    return res
      .status(500)
      .json(err instanceof Error ? err.message : "Something went wrong");
  }
}
