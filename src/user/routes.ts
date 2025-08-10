import express from "express";
import { me, signIn, signUp, verifyEmail } from "./controller";

const userRouter = express.Router();

userRouter.route("/signup").post(signUp);
userRouter.route("/signin").post(signIn);
userRouter.route("/verify-email").get(verifyEmail);
userRouter.route("/me").get(me);

export { userRouter };
