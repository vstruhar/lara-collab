export type User = {
    id: BigInteger;
    name: String;
    email: String;
    phone: String;
    job_title: String;
    avatar: String;
    rate?: BigInteger | null;
    created_at: String;
};
